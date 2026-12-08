/**
 * @NApiVersion 2.1
 * @NScriptType Suitelet
 */

define(['N/file', 'SuiteBundles/Bundle 548734/O/core.js', 'SuiteBundles/Bundle 548734/O/core.sql.js', '../modules/oTWC_sdsRender.js', '../data/oTWC_sds.js', '../data/oTWC_file.js', '../data/oTWC_site.js', '../data/oTWC_config.js', '../data/oTWC_srf.js', '../data/oTWC_utils.js'],
    (file, core, coreSql, sdsRender, twcSds, twcFile, twcSite, twcConfig, twcSrf, twcUtils) => {

        // @@NOTE: Radix migrated SRF from Licence Requested on: the SDS is the PDF imported from Radix, it is never rendered (the migrated SDS has no items)
        const RADIX_PDF_STATUS = [twcUtils.SrfStatus.LicenceRequested, twcUtils.SrfStatus.LicenceIssued, twcUtils.SrfStatus.LicenceSigned, twcUtils.SrfStatus.LicenceExecuted, twcUtils.SrfStatus.Completed];

        const onRequest = (context) => {
            try {
                // @@IMPORTANT: the SDS is customer information only: agent pass (contractor) users can never see / print it (oTWC_config.js: canSeeSds)
                //              userInfo with the context: the SDS permission ('SDS Files' feature) is checked too (client request, NEXUS permissions)
                var userInfo = twcConfig.userInfo(context);
                var radixPdfOnly = false;
                if (!context.request.parameters.sdsId) {
                    var srfInfo = coreSql.first(`
                        select  ${twcSrf.Fields.CUSTOMER} as customer, ${twcSrf.Fields.RADIX_MIGRATED} as radix_migrated, ${twcSrf.Fields.SRF_STATUS} as status
                        from    ${twcSrf.Type}
                        where   id = ${parseInt(context.request.parameters.recId) || 0}
                    `);
                    if (!twcConfig.canSeeSds(userInfo, srfInfo?.customer)) { throw new Error('You do not have access to this SDS'); }
                    radixPdfOnly = srfInfo?.radix_migrated == 'T' && RADIX_PDF_STATUS.indexOf(parseInt(srfInfo.status)) >= 0;
                } else if (twcConfig.getFeatureLevel(userInfo, 'otwc_sdsfiles_sl') < twcConfig.PERMISSION_LEVEL.VIEW) {
                    throw new Error('You do not have access to this SDS');
                }

                var pdfFile = null;
                if (context.request.parameters.fromFile == 'T' || radixPdfOnly) {
                    // @@NOTE: the SDS is identified by its SRF (recId) or directly by its id (sdsId, TL SDS Files page: oTWC_sdsFiles.js)
                    var whereClause = `sds.${twcSds.Fields.SRF} = ${parseInt(context.request.parameters.recId) || 0}`;
                    if (context.request.parameters.sdsId) {
                        // @@IMPORTANT: TL SDS Files: only the SDS of the logged in profile's company can be opened (same rule as oTWC_sdsFilesUtils.js: getSdsFiles)
                        whereClause = `sds.id = ${parseInt(context.request.parameters.sdsId) || 0} and sds.${twcSds.Fields.CUSTOMER} = ${parseInt(userInfo.companyProfile?.id) || 0}`;
                    }
                    var pdf = coreSql.first(`
                            select  f.${twcFile.Fields.FILE} as file_id,
                                    site.${twcSite.Fields.SITE_NAME} as site_name,
                                    BUILTIN.DF(sds.${twcSds.Fields.CUSTOMER}) as customer_name,
                                    sds.name as sds_number,
                                    TO_CHAR(sds.created, 'DD-MM-YYYY') as created_date
                            from    ${twcSds.Type} sds
                            join    ${twcFile.Type} f on f.id = sds.${twcSds.Fields.PDF}
                            left join ${twcSite.Type} site on site.id = sds.${twcSds.Fields.SITE}
                            where   ${whereClause}
                    `);
                    if (pdf?.file_id) {
                        pdfFile = file.load({ id: pdf.file_id });
                        // @@NOTE: not saved, only sets the name sent to the browser (Content-Disposition), used by the PDF viewer when downloading
                        pdfFile.name = twcSds.getPdfFileName(pdf.site_name, pdf.customer_name, pdf.sds_number, pdf.created_date);
                    }
                }
                // @@NOTE: an SDS requested by id must never fall back to rendering (no SRF id), not found = not allowed or no PDF
                if (!pdfFile && context.request.parameters.sdsId) { throw new Error('SDS PDF not found'); }
                if (!pdfFile && radixPdfOnly) { throw new Error('The SDS PDF is not there: this SRF was migrated from Radix and its SDS PDF has not been imported'); }
                if (!pdfFile) {
                    // @@NOTE: this should only happen when the file is generated, reviewed, signed and executed
                    pdfFile = sdsRender.renderSDS(context, context.request.parameters.recId, context.request.parameters.forceSave == 'T');
                }
                context.response.writeFile({ file: pdfFile, isInline: true });
            } catch (e) {
                context.response.write(`<h3>PDF Generation Failed</h3><pre>${e.message}<hr />${e.stack}</pre>`);
            }
        };

        return {
            onRequest
        };

    });
