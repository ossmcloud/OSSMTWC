/**
 * @NApiVersion 2.1
 * @NModuleScope public
 */
define(['N/file', 'N/runtime', 'SuiteBundles/Bundle 548734/O/core.js', 'SuiteBundles/Bundle 548734/O/core.sql.js', 'SuiteBundles/Bundle 548734/O/core.base64.js', 'SuiteBundles/Bundle 548734/O/data/rec.utils.js', '../../O/oTWC_themes.js', '../../data/oTWC_icons.js', '../../O/controls/oTWC_ui_ctrl.js'],
    (file, runtime, core, coreSql, b64, recu, twcThemes, twcIcons, twcUI) => {

        // @@NOTE: user preferences (theme / font size / grid borders, O/oTWC_userPref.js dialog): same entity field as Nexus (data/oTWC_config.js: FIELD_ENTITY_USER_PREF)
        //         but read / written directly on the logged in employee, as twcConfig.getUserPref / setUserPref need the Nexus user info
        //         report users are NetSuite employees (standard roles)
        const FIELD_ENTITY_USER_PREF = 'custentity_twc_userpref';

        function getUserPref() {
            try {
                var userPref = recu.lookUp('employee', runtime.getCurrentUser().id, FIELD_ENTITY_USER_PREF);
                if (userPref) { userPref = JSON.parse(userPref); }
                return userPref || {};
            } catch (error) {
                core.logError('AP-AGING-GET-USER-PREF', error.message);
                return {};
            }
        }

        function setUserPref(userPref) {
            try {
                recu.submit('employee', runtime.getCurrentUser().id, FIELD_ENTITY_USER_PREF, userPref);
            } catch (error) {
                core.logError('AP-AGING-SET-USER-PREF', error.message);
            }
        }

        // @@NOTE: custom A/P Aging report (reports/oTWC_apAging_sl.js), NOT a Nexus page: no Nexus user info / permissions, access is controlled by the
        //         NetSuite roles on the Suitelet deployment. The query is reports/sql/ap_aging.sql (placeholders {AS_OF_DATE} and {AGE_BY_DATE})
        const SQL_FILE = 'SuiteScripts/OSSMTWC/reports/sql/ap_aging.sql';
        const VIEW_FILE = 'SuiteScripts/OSSMTWC/reports/views/oTWC_apAging.html';

        // @@IMPORTANT: these values are injected in the sql text, only the keys of this map can ever reach the query (never the raw parameter)
        //              vendor credits have no due date: they age by transaction date (journals: the sql returns trandate as duedate)
        const AGE_BY = {
            trandate: { text: 'Transaction Date', sql: 't.trandate' },
            duedate: { text: 'Due Date', sql: 'NVL(t.duedate, t.trandate)' },
        };

        // @@NOTE: same as the NetSuite A/P Aging: current <= 0 days, then 1-30, 31-60, 61-90, over 90 (max = inclusive upper bound of the bucket)
        const BUCKETS = [
            { id: 'current', title: 'Current', max: 0 },
            { id: 'd30', title: '1 - 30 Days', max: 30 },
            { id: 'd60', title: '31 - 60 Days', max: 60 },
            { id: 'd90', title: '61 - 90 Days', max: 90 },
            { id: 'older', title: 'Older (> 90 Days)', max: null },
        ];
        const TOTAL = { id: 'total', title: 'Total' };
        const COLUMN_GROUPS = BUCKETS.concat([TOTAL]);

        const AMOUNTS = [
            { id: 'amount_due', title: 'Amount Due' },
            { id: 'amount_due_wht', title: 'Amount Due<br />Incl. WHT' },
            { id: 'wht_tax', title: 'WHT', cssClass: 'twc-ap-wht' },     // @@NOTE: css class on the header and value cells (reports/views/oTWC_apAging.html)
        ];

        const TRAN_TYPES = { VendBill: 'Bill', VendCred: 'Bill Credit', Journal: 'Journal' };

        const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

        // @@REVIEW: duplicated escaping helper (see the escAttr / escHtml consolidation TODO)
        function esc(v) {
            if (v === null || v === undefined) { return ''; }
            return v.toString().replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
        }

        function toFloat(v) {
            var n = parseFloat(v);
            return isNaN(n) ? 0 : n;
        }

        // @@NOTE: 2 decimals, thousands separator, negatives in brackets (class twc-ap-neg), zero dimmed (class twc-ap-zero) or blank when blankZero
        function fmt(v, blankZero) {
            var n = Math.round(toFloat(v) * 100) / 100;
            if (n == 0) { return blankZero ? '' : '<span class="twc-ap-zero">0.00</span>'; }
            var s = Math.abs(n).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
            return n < 0 ? `<span class="twc-ap-neg">(${s})</span>` : s;
        }

        function newTotals() {
            var totals = {};
            core.array.each(COLUMN_GROUPS, g => {
                totals[g.id] = {};
                core.array.each(AMOUNTS, a => { totals[g.id][a.id] = 0; });
            });
            return totals;
        }

        function addToTotals(totals, bucketId, row) {
            core.array.each(AMOUNTS, a => {
                var v = toFloat(row[a.id]);
                totals[bucketId][a.id] += v;
                totals[TOTAL.id][a.id] += v;
            });
        }

        function getBucket(ageDays) {
            // @@NOTE: no age (should not happen) => current
            if (ageDays === null || ageDays === undefined || ageDays === '') { return BUCKETS[0].id; }
            var age = parseInt(ageDays);
            var bucket = BUCKETS.find(b => { return b.max === null || age <= b.max; });
            return bucket.id;
        }

        function renderPage(pageData) {
            var css = file.load('SuiteScripts/OSSMTWC/ui/css/oTWC.css').getContents();
            css += file.load('SuiteScripts/OSSMTWC/O/css/html.styles.css').getContents();
            css = css.replace('/*THEME*/', twcThemes.css(pageData.userPref || {}));

            var filters = '';
            filters += twcUI.render({ type: twcUI.CTRL_TYPE.DATE, id: 'as_of_date', label: 'As Of Date', mandatory: true, value: pageData.asOfDate || '' });
            filters += twcUI.render({
                type: twcUI.CTRL_TYPE.SELECT, id: 'age_by', label: 'Age By', noEmpty: true, value: pageData.ageBy,
                dataSource: Object.keys(AGE_BY).map(k => { return { value: k, text: AGE_BY[k].text }; })
            });
            filters += twcUI.render({ type: twcUI.CTRL_TYPE.BUTTON, id: 'run-report', label: '&nbsp;', value: 'Run Report' });
            // @@NOTE: quick search on the report shown (client side, reports/oTWC_apAging_cs.js: applySearch)
            filters += twcUI.render({ type: twcUI.CTRL_TYPE.TEXT, id: 'quick_search', label: 'Quick Search', hint: 'vendor or transaction number', width: '250px', inputDelay: 300 });

            var html = file.load(VIEW_FILE).getContents();
            html = html.replace('/** STYLES **/', css);
            // @@NOTE: setTheme / setFontSize / setGridBorder, used by the user preferences dialog to preview the changes
            html = html.replace('/** THEME **/', twcThemes.js());
            html = html.replaceAll('{FILTERS}', filters);
            html = html.replaceAll('{PAGE_VERSION}', pageData.pageVersion || '');
            html = html.replaceAll('{PAGE_DATA}', b64.encode(JSON.stringify(pageData)));
            for (var k in twcIcons.ICONS) {
                html = html.replaceAll(`{ICON_${k.toUpperCase()}}`, twcIcons.ICONS[k]);
            }
            return html;
        }

        function getData(asOfDate, ageBy) {
            if (!DATE_REGEX.test(asOfDate || '')) { throw new Error(`Invalid As Of Date: ${asOfDate || 'EMPTY'}`); }
            if (!AGE_BY[ageBy]) { throw new Error(`Invalid Age By: ${ageBy || 'EMPTY'}`); }

            var sql = file.load(SQL_FILE).getContents();
            sql = sql.replaceAll('{AS_OF_DATE}', asOfDate);
            sql = sql.replaceAll('{AGE_BY_DATE}', AGE_BY[ageBy].sql);

            // @@REVIEW: check coreSql.run returns all the rows when the open items are more than 5000
            var rows = coreSql.run(sql);

            var vendors = {}; var grandTotals = newTotals();
            core.array.each(rows, row => {
                var bucketId = getBucket(row.tran_age_days);
                row.bucket = bucketId;

                var vendorKey = row.entity || 'none';
                if (!vendors[vendorKey]) {
                    vendors[vendorKey] = { id: row.entity, name: row.vendor || '- no vendor -', totals: newTotals(), transactions: [] };
                }
                var vendor = vendors[vendorKey];
                vendor.transactions.push(row);
                addToTotals(vendor.totals, bucketId, row);
                addToTotals(grandTotals, bucketId, row);
            });

            var list = Object.keys(vendors).map(k => { return vendors[k]; });
            list.sort((a, b) => { return a.name.toString().localeCompare(b.name.toString(), undefined, { sensitivity: 'base' }); });
            // @@NOTE: oldest first (by the aging date), then by document number
            core.array.each(list, v => {
                v.transactions.sort((a, b) => {
                    return (parseInt(b.tran_age_days || 0) - parseInt(a.tran_age_days || 0)) || (a.tranid || '').toString().localeCompare((b.tranid || '').toString());
                });
            });

            return { vendors: list, grandTotals: grandTotals, rowCount: rows.length };
        }

        function renderAmountCells(totals, blankZero, onlyBucket) {
            var html = '';
            core.array.each(COLUMN_GROUPS, g => {
                core.array.each(AMOUNTS, (a, idx) => {
                    var show = !onlyBucket || g.id == onlyBucket || g.id == TOTAL.id;
                    var cssClass = `twc-ap-num${idx == 0 ? ' twc-ap-group-start' : ''}${g.id == TOTAL.id ? ' twc-ap-total-col' : ''}${a.cssClass ? ` ${a.cssClass}` : ''}`;
                    html += `<td class="${cssClass}">${show ? fmt(totals[g.id][a.id], blankZero) : ''}</td>`;
                });
            });
            return html;
        }

        function renderTable(data, options) {
            if (data.vendors.length == 0) {
                return `<div class="twc-ap-empty">No open payables as of ${esc(options.asOfDate)}</div>`;
            }

            var html = '<table class="twc-ap-aging"><thead>';
            html += `<tr><th rowspan="2" class="twc-ap-vendor-col"><span class="twc-ap-expand-all" title="expand / collapse all">+</span> Vendor</th>`;
            core.array.each(COLUMN_GROUPS, g => {
                html += `<th colspan="${AMOUNTS.length}" class="twc-ap-group-start${g.id == TOTAL.id ? ' twc-ap-total-col' : ''}">${g.title}</th>`;
            });
            html += '</tr><tr>';
            core.array.each(COLUMN_GROUPS, g => {
                core.array.each(AMOUNTS, (a, idx) => {
                    html += `<th class="twc-ap-num${idx == 0 ? ' twc-ap-group-start' : ''}${g.id == TOTAL.id ? ' twc-ap-total-col' : ''}${a.cssClass ? ` ${a.cssClass}` : ''}">${a.title}</th>`;
                });
            });
            html += '</tr></thead><tbody>';

            core.array.each(data.vendors, (vendor, vIdx) => {
                // @@NOTE: data-search: lower case text the quick search matches (reports/oTWC_apAging_cs.js: applySearch), vendor name / transaction number
                html += `<tr class="twc-ap-vendor" data-vendor="${vIdx}" data-search="${esc(vendor.name.toString().toLowerCase())}">`;
                html += `<td class="twc-ap-vendor-col"><span class="twc-ap-expand">+</span> ${esc(vendor.name)} <span class="twc-ap-count">(${vendor.transactions.length})</span></td>`;
                html += renderAmountCells(vendor.totals, false);
                html += '</tr>';

                core.array.each(vendor.transactions, tran => {
                    var tranTotals = newTotals();
                    addToTotals(tranTotals, tran.bucket, tran);
                    var tranName = `${TRAN_TYPES[tran.type] || esc(tran.type)} ${esc(tran.tranid || `#${tran.id}`)}`;
                    var meta = `${esc(tran.trandate)}${tran.duedate ? ` &middot; due ${esc(tran.duedate)}` : ''} &middot; ${esc(tran.tran_age_days)} days`;
                    html += `<tr class="twc-ap-child" data-parent="${vIdx}" data-search="${esc((tran.tranid || '').toString().toLowerCase())}">`;
                    html += `<td class="twc-ap-vendor-col"><a href="/app/accounting/transactions/transaction.nl?id=${esc(tran.id)}" target="_blank">${tranName}</a> <span class="twc-ap-meta">${meta}</span></td>`;
                    html += renderAmountCells(tranTotals, true, tran.bucket);
                    html += '</tr>';
                });
            });

            html += '</tbody><tfoot><tr class="twc-ap-grand-total">';
            html += `<td class="twc-ap-vendor-col">Total (${data.vendors.length} vendors, ${data.rowCount} transactions)</td>`;
            html += renderAmountCells(data.grandTotals, false);
            html += '</tr></tfoot></table>';
            return html;
        }

        // @@NOTE: csv export (export icon, reports/oTWC_apAging_cs.js: exportCsv), same data as the table: one line per vendor (its totals), followed by its transactions
        //         (amounts only in their bucket and in the total, as on screen) and the grand total. 'Line Type' tells the lines apart (to filter in excel)
        //         plain numbers: 2 decimals, no thousands separator, negatives with the minus sign
        function renderCsv(data) {
            const csvValue = (v) => {
                if (v === null || v === undefined) { return ''; }
                return `"${v.toString().replace(/"/g, '""')}"`;
            };
            const csvAmounts = (totals, onlyBucket) => {
                var values = [];
                core.array.each(COLUMN_GROUPS, g => {
                    core.array.each(AMOUNTS, a => {
                        var show = !onlyBucket || g.id == onlyBucket || g.id == TOTAL.id;
                        values.push(show ? (Math.round(toFloat(totals[g.id][a.id]) * 100) / 100).toFixed(2) : '');
                    });
                });
                return values;
            };

            var header = ['Line Type', 'Vendor', 'Type', 'Document Number', 'Date', 'Due Date', 'Age (Days)'];
            core.array.each(COLUMN_GROUPS, g => {
                core.array.each(AMOUNTS, a => { header.push(`${g.title} - ${a.title.replace('<br />', ' ')}`); });
            });

            // @@NOTE: the header must be the first line (excel filters), as of date / age by are in the file name (client side)
            var lines = [header.map(csvValue).join(',')];
            core.array.each(data.vendors, vendor => {
                lines.push(['Vendor', vendor.name, '', '', '', '', ''].map(csvValue).concat(csvAmounts(vendor.totals)).join(','));
                core.array.each(vendor.transactions, tran => {
                    var tranTotals = newTotals();
                    addToTotals(tranTotals, tran.bucket, tran);
                    lines.push(['Transaction', vendor.name, TRAN_TYPES[tran.type] || tran.type, tran.tranid || `#${tran.id}`, tran.trandate, tran.duedate, tran.tran_age_days].map(csvValue).concat(csvAmounts(tranTotals, tran.bucket)).join(','));
                });
            });
            lines.push(['Total', `${data.vendors.length} vendors, ${data.rowCount} transactions`, '', '', '', '', ''].map(csvValue).concat(csvAmounts(data.grandTotals)).join(','));
            return lines.join('\r\n');
        }

        function run(options) {
            options = options || {};
            var data = getData(options.asOfDate, options.ageBy);
            return {
                html: renderTable(data, options),
                csv: data.vendors.length > 0 ? renderCsv(data) : '',
                rowCount: data.rowCount,
                vendorCount: data.vendors.length,
            };
        }

        return {
            AGE_BY: AGE_BY,
            getThemes: twcThemes.get,
            getUserPref: getUserPref,
            setUserPref: setUserPref,
            renderPage: renderPage,
            run: run,
        }
    });
