/**
 * @NApiVersion 2.1
 * @NScriptType ClientScript
 * @NModuleScope public
 * @NAmdConfig  /SuiteBundles/Bundle 548734/O/config.json
 */
define(['SuiteBundles/Bundle 548734/O/core.js', 'SuiteBundles/Bundle 548734/O/core.https.j.js', '../ui/views/oTWC_baseView.js', '../O/oTWC_dialogEx.js', '../O/oTWC_userPref.js'],
    (core, https, twcBaseView, dialog, userPref) => {

        // @@HARDCODED @@GO-LIVE :: Suitelet script id (customscript_otwc_apaging_sl / customdeploy_otwc_apaging_sl), must be the same on SB and LIVE
        const SCRIPT_ID = 'otwc_apaging_sl';

        // @@NOTE: custom A/P Aging report page (reports/oTWC_apAging_sl.js), not a Nexus page (no navigation / permissions)
        //         user preferences (gear icon): the Nexus dialog (O/oTWC_userPref.js), saved by this Suitelet on the employee record
        class TWCApAgingPage extends twcBaseView.TWCPageBase {
            #running = false;
            #lastCsv = null;
            constructor() {
                super({ scriptId: SCRIPT_ID });
            }

            initPage() {
                // @@NOTE: the NetSuite page header is hidden by the view css (reports/views/oTWC_apAging.html), so no need for the Redwood
                //         negative top margin TWCPageBase.init sets on the page (it would hide the filters)
                jQuery('.twc_page').css('margin-top', '0px');

                if (!this.ui.getValue('as_of_date')) {
                    var today = new Date();
                    this.ui.getControl('as_of_date').setValue(`${today.getFullYear()}-${(today.getMonth() + 1).toString().padStart(2, '0')}-${today.getDate().toString().padStart(2, '0')}`);
                }

                this.ui.on('click', e => {
                    if (e.id == 'run-report') { this.runReport(); }
                });

                // @@NOTE: quick search, on screen only (no reload), the control has an input delay (reports/modules/oTWC_apAgingEngine.js: renderPage)
                this.ui.on('input', e => {
                    if (e.id == 'quick_search') { this.applySearch(); }
                });

                // @@NOTE: export icon (left of the gear icon, reports/views/oTWC_apAging.html), not a .twc_action so TWCPageBase does not handle it
                this.page.find('#twc-ap-export-csv').click(e => { this.exportCsv(); });

                // @@NOTE: the page is shown first, then the report runs (with the wait overlay)
                window.setTimeout(() => { this.runReport(); }, 50);
            }

            async runReport() {
                if (this.#running) { return; }
                var asOfDate = this.ui.getValue('as_of_date');
                var ageBy = this.ui.getValue('age_by');
                if (!asOfDate) {
                    dialog.error('Please enter the As Of Date');
                    return;
                }

                this.#running = true;
                this.wait();
                this.waitMessage('running report, please wait...');
                try {
                    // @@NOTE: not this.post(): on a network error it shows the error but never resolves, which would leave the overlay up
                    var res = await https.promise.post({ url: core.url.script(SCRIPT_ID, { action: 'run' }), body: { asOfDate: asOfDate, ageBy: ageBy } });
                    if (res.error) { throw res; }

                    // @@NOTE: the csv of the report shown (built by the server with the table, reports/modules/oTWC_apAgingEngine.js: renderCsv)
                    this.#lastCsv = { csv: res.csv, asOfDate: asOfDate, ageBy: ageBy };

                    var result = this.page.find('#twc-ap-aging-result');
                    result.html(res.html);
                    result.height(window.innerHeight - result.offset().top - 15);
                    this.initExpandCollapse(result);
                    this.applySearch();
                } catch (error) {
                    console.log(error);
                    dialog.error(error.error || error.message || error);
                } finally {
                    this.waitClose();
                    this.#running = false;
                }
            }

            exportCsv() {
                if (this.#running) { return; }
                if (!this.#lastCsv?.csv) {
                    dialog.message('There is nothing to export, please run the report first');
                    return;
                }
                // @@NOTE: utf-8 BOM so excel shows accented vendor names correctly
                var blobUrl = URL.createObjectURL(new Blob(['\ufeff' + this.#lastCsv.csv], { type: 'text/csv;charset=utf-8' }));
                var link = document.createElement('a');
                link.href = blobUrl;
                link.download = `AP Aging ${this.#lastCsv.asOfDate} (by ${this.#lastCsv.ageBy == 'duedate' ? 'due date' : 'transaction date'}).csv`;
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
                window.setTimeout(() => { URL.revokeObjectURL(blobUrl); }, 1000);
            }

            getChildRows(container, vendorRow) {
                return container.find(`tr.twc-ap-child[data-parent="${vendorRow.data('vendor')}"]`);
            }

            setExpanded(container, vendorRow, expand) {
                vendorRow.find('.twc-ap-expand').html(expand ? '-' : '+');
                vendorRow.toggleClass('twc-ap-expanded', expand);
                this.getChildRows(container, vendorRow).toggleClass('twc-ap-child-visible', expand);
            }

            // @@NOTE: quick search (case insensitive, data-search attributes set by reports/modules/oTWC_apAgingEngine.js: renderTable)
            //         vendor name match       => the vendor is shown with all its transactions (expanded or not, as it was)
            //         transaction number match => the vendor is expanded automatically, only the matching transactions are shown (unless the vendor name matches too)
            //         no match                => the vendor and its transactions are hidden
            //         the vendors expanded by the search are collapsed again when the search changes. The grand total is not filtered (all vendors)
            applySearch() {
                var container = this.page.find('#twc-ap-aging-result');
                var text = (this.ui.getValue('quick_search') || '').trim().toLowerCase();

                container.find('tr.twc-ap-search-expanded').each((idx, row) => {
                    var vendorRow = jQuery(row);
                    vendorRow.removeClass('twc-ap-search-expanded');
                    this.setExpanded(container, vendorRow, false);
                });
                container.find('tr.twc-ap-search-hidden').removeClass('twc-ap-search-hidden');
                container.find('tr.twc-ap-search-match').removeClass('twc-ap-search-match');
                container.find('.twc-ap-no-match').remove();
                if (!text) { return; }

                var visibleVendors = 0;
                container.find('tr.twc-ap-vendor').each((idx, row) => {
                    var vendorRow = jQuery(row);
                    var children = this.getChildRows(container, vendorRow);
                    var vendorMatch = (vendorRow.attr('data-search') || '').indexOf(text) >= 0;
                    var tranMatches = children.filter((i, c) => { return (jQuery(c).attr('data-search') || '').indexOf(text) >= 0; });

                    if (!vendorMatch && tranMatches.length == 0) {
                        vendorRow.addClass('twc-ap-search-hidden');
                        children.addClass('twc-ap-search-hidden');
                        return;
                    }
                    visibleVendors++;

                    if (tranMatches.length > 0) {
                        tranMatches.addClass('twc-ap-search-match');
                        if (!vendorMatch) { children.not(tranMatches).addClass('twc-ap-search-hidden'); }
                        if (!vendorRow.hasClass('twc-ap-expanded')) {
                            vendorRow.addClass('twc-ap-search-expanded');
                            this.setExpanded(container, vendorRow, true);
                        }
                    }
                });

                if (visibleVendors == 0 && container.find('table.twc-ap-aging').length > 0) {
                    container.find('table.twc-ap-aging').before('<div class="twc-ap-no-match">No vendors or transaction numbers match the quick search</div>');
                }
            }

            initExpandCollapse(container) {
                const setExpanded = (vendorRow, expand) => {
                    // @@NOTE: expanded / collapsed by hand: no longer collapsed when the search changes
                    vendorRow.removeClass('twc-ap-search-expanded');
                    this.setExpanded(container, vendorRow, expand);
                };

                container.find('tr.twc-ap-vendor').click(e => {
                    var vendorRow = jQuery(e.currentTarget);
                    setExpanded(vendorRow, !vendorRow.hasClass('twc-ap-expanded'));
                });

                container.find('.twc-ap-expand-all').click(e => {
                    e.preventDefault();
                    e.stopPropagation();
                    var expandAll = jQuery(e.currentTarget);
                    var expand = expandAll.html() == '+';
                    expandAll.html(expand ? '-' : '+');
                    container.find('tr.twc-ap-vendor').each((idx, row) => { setExpanded(jQuery(row), expand); });
                });
            }
        }

        function pageInit(context) {
            // @@NOTE: same globals as the Nexus pages (ui/js/oTWC_pageBase.js: init), TWCPageBase opens window.twc.userPref on the gear icon click (data-action="user-pref")
            window.twc = {};
            window.twc.page = new TWCApAgingPage();
            window.twc.userPref = userPref.get(window.twc.page.data, SCRIPT_ID);
            window.twc.page.init();
        }

        return {
            pageInit: pageInit,
        }
    });
