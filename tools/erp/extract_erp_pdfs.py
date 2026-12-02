"""Build COIN's ERP data packs from the two SAP / MRN PDF extracts.

    python -I tools/erp/extract_erp_pdfs.py "<Item Master>.pdf" "<Consolidated MRN>.pdf" src/data/erp

Reads every page by word position (PyMuPDF), so a column never slides into its neighbour, and writes:

    src/data/erp/itemMaster.json   SAP material master, one row per material and plant, every column of the PDF
    src/data/erp/mrnFy26.json      MRN pivot: business unit x item code x unit price, amount per month, row total

It stops with an error when a check fails: an MRN row whose months do not add up to its total, month totals that differ
from the PDF's Grand Total row, or an Item Master page that lost rows.
"""
import json
import os
import re
import sys

import pymupdf

ITEM_COLUMNS = [  # PDF header word -> field
    ('Material', 'material'), ('Plant', 'plant'), ('Val.', 'valType'), ('Description', 'description'), ('Last', 'lastChange'),
    ('BUn', 'unit'), ('PGr', 'pgr'), ('ABC', 'abc'), ('ValCl', 'valClass'), ('Price', 'price'), ('Crcy', 'currency'),
    ('Per', 'per'), ('Created', 'createdBy'), ('Matl', 'matlGroup'), ('MTyp', 'mtyp'),
]
MONTHS = ['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep']


def lines_of(page, tol=2.5):
    """Words grouped into visual lines (same baseline), left to right"""
    rows = []
    for w in sorted(page.get_text('words'), key=lambda w: (round(w[1], 1), w[0])):
        yc = (w[1] + w[3]) / 2
        for r in rows:
            if abs(r['y'] - yc) <= tol:
                r['w'].append(w)
                break
        else:
            rows.append({'y': yc, 'w': [w]})
    rows.sort(key=lambda r: r['y'])
    for r in rows:
        r['w'].sort(key=lambda w: w[0])
    return rows


def num(s):
    s = s.replace(',', '')
    neg = s.startswith('(') and s.endswith(')')
    try:
        v = float(s.strip('()'))
    except ValueError:
        return None
    return -v if neg else v


def iso(d):
    m = re.fullmatch(r'(\d{2})\.(\d{2})\.(\d{4})', d)
    return f'{m[3]}-{m[2]}-{m[1]}' if m else d


def item_master(path):
    doc = pymupdf.open(path)
    head = next(r for r in lines_of(doc[0]) if {'Material', 'MTyp'} <= {w[4] for w in r['w']})
    hx = {}
    for w in head['w']:
        hx.setdefault(w[4], w[0])
    starts = [(hx[h], f) for h, f in ITEM_COLUMNS]
    rows, per_page = [], []
    for page in doc:
        n = 0
        for line in lines_of(page):
            ws = line['w']
            if not re.fullmatch(r'\d{6,}', ws[0][4]):
                continue
            cells = {f: [] for _, f in ITEM_COLUMNS}
            for w in ws:
                field = 'material'
                for x, f in starts:
                    if w[0] >= x - 4:
                        field = f
                # numbers are right-aligned: a price can start left of its header, the currency sits under Crcy
                if field in ('valClass', 'currency') and w[4] != 'INR' and ('.' in w[4]) and num(w[4]) is not None:
                    field = 'price'
                cells[field].append(w[4])
            r = {f: ' '.join(v) for f, v in cells.items()}
            r['price'] = num(r['price'])
            r['per'] = int(r['per']) if r['per'].isdigit() else r['per']
            r['lastChange'] = iso(r['lastChange'])
            assert r['price'] is not None, f'no price on {r}'
            rows.append(r)
            n += 1
        per_page.append(n)
    return rows, per_page


def mrn(path):
    doc = pymupdf.open(path)
    hx, rows, grand, title = None, [], None, None
    for page in doc:
        lines = lines_of(page)
        for line in lines:
            texts = [w[4] for w in line['w']]
            if 'Apr' in texts and 'Grand' in texts:
                hx = {w[4]: w[0] for w in line['w']}
        assert hx, 'MRN header not found'
        # a month's amount is right-aligned and ends just left of the next month's label
        rights = [hx[MONTHS[k + 1]] if k + 1 < len(MONTHS) else hx['Grand'] - 6 for k in range(len(MONTHS))]
        for line in lines:
            ws = line['w']
            texts = [w[4] for w in ws]
            if texts[:2] == ['Grand', 'Total'] and len(texts) == 2 + len(MONTHS) + 1:
                grand = [num(t) for t in texts[2:]]
                continue
            if texts[0] != 'Amber':
                continue
            i = next(k for k, t in enumerate(texts) if t.endswith(')')) + 1
            bu = ' '.join(texts[:i])
            code, price = texts[i], num(texts[i + 1])
            months, total = [None] * len(MONTHS), None
            for w in ws[i + 2:]:
                v = num(w[4])
                k = next((k for k, r in enumerate(rights) if w[2] <= r + 6), None)
                if k is None:
                    total = v
                else:
                    months[k] = v
            rows.append({'bu': bu, 'code': code, 'price': price, 'months': months, 'total': total})
    return rows, grand


def compact_items(rows):
    """Columns that hold one value in every row become constants; the rest stay per row (smaller in browser storage)"""
    fields = [f for _, f in ITEM_COLUMNS]
    constants = {f: rows[0][f] for f in fields if len({r[f] for r in rows}) == 1}
    columns = [f for f in fields if f not in constants]
    return constants, columns, [[r[f] for f in columns] for r in rows]


def main(item_pdf, mrn_pdf, outdir):
    items, per_page = item_master(item_pdf)
    lines, grand = mrn(mrn_pdf)

    # checks: every MRN row adds up, the month columns add up to the PDF's Grand Total row, no page lost rows
    for r in lines:
        s = round(sum(v for v in r['months'] if v is not None), 2)
        assert abs(s - r['total']) < 0.01, f"MRN row does not add up: {r}"
    for k, m in enumerate(MONTHS):
        s = round(sum(r['months'][k] or 0 for r in lines), 2)
        assert abs(s - grand[k]) < 0.01, f'{m}: rows add up to {s}, PDF Grand Total says {grand[k]}'
    assert abs(round(sum(r['total'] for r in lines), 2) - grand[-1]) < 0.01, 'MRN grand total differs'
    short = [(i + 1, n) for i, n in enumerate(per_page) if n not in (50, 51) and i + 1 < len(per_page)]
    assert not short, f'Item Master pages with an unexpected row count: {short}'

    constants, columns, packed = compact_items(items)
    units = sorted({r['bu'] for r in lines}, key=lambda b: [r['bu'] for r in lines].index(b))
    os.makedirs(outdir, exist_ok=True)
    item_pack = {
        'kind': 'item-master',
        'source': {'file': os.path.basename(item_pdf), 'title': 'Item Master', 'system': 'SAP', 'asOf': '2026-10-21', 'pages': len(per_page)},
        'constants': constants, 'columns': columns, 'rows': packed,
    }
    mrn_pack = {
        'kind': 'mrn',
        'source': {'file': os.path.basename(mrn_pdf), 'title': "Consolidated MRN FY'26", 'fy': "FY'26", 'pages': len(pymupdf.open(mrn_pdf)),
                   'measure': 'Sum of Amount (INR) by MRN date', 'vendorFilter': '(Multiple Items)'},
        'months': MONTHS, 'businessUnits': units,
        'rows': [[units.index(r['bu']), r['code'], r['price'], r['months'], r['total']] for r in lines],
        'grandTotal': {'months': grand[:-1], 'total': grand[-1]},
    }
    with open(os.path.join(outdir, 'itemMaster.json'), 'w', encoding='utf-8') as f:
        json.dump(item_pack, f, ensure_ascii=False, separators=(',', ':'))
    with open(os.path.join(outdir, 'mrnFy26.json'), 'w', encoding='utf-8') as f:
        json.dump(mrn_pack, f, ensure_ascii=False, separators=(',', ':'))
    print(f'Item Master: {len(items)} rows, {len({r["material"] for r in items})} materials, {len(per_page)} pages; constants {constants}')
    print(f'MRN: {len(lines)} rows, {len({r["code"] for r in lines})} item codes, {len(units)} business units, total {grand[-1]:,.2f}')


if __name__ == '__main__':
    main(*sys.argv[1:4])
