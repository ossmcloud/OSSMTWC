/**
 * @NApiVersion 2.1
 * @NScriptType ScheduledScript
 */
// @@NOTE: ONE-OFF FIX - purchase order item lines with a project but no line customer (logic in modules/oTWC_poFix.js)
//         parameter custscript_otwc_po_fix_svc_p1 (JSON): { dryRun, lastId, logFileId, totals }
//              - no parameter / empty => DRY RUN (nothing saved, log only)
//              - {"dryRun":false} => real run
//         log file: SuiteScripts (folder -15) > PO_FIX[_DRYRUN]_YYYY.MM.DD_HH.MM.log, appended every few POs
//         re-queues itself (same deployment) when governance runs low, passing the resume cursor and the log file id
define(['N/runtime', 'N/task', 'N/file', 'N/format', 'SuiteBundles/Bundle 548734/O/core.js', '../modules/oTWC_poFix.js'],
    (runtime, task, file, format, core, twcPoFix) => {

        // @@HARDCODED @@GO-LIVE :: script / deployment / parameter ids (must match the script record)
        const SCRIPT_ID = 'customscript_otwc_po_fix_svc';
        const DEPLOY_ID = 'customdeploy_otwc_po_fix_svc';
        const PARAM_ID = 'custscript_otwc_po_fix_svc_p1';
        // @@HARDCODED @@GO-LIVE :: SuiteScripts folder
        const LOG_FOLDER = -15;

        // @@NOTE: units kept for one more PO (load 10 + save 20 + queries), the log flush (file load 10 + save 20) and the re-queue (task submit 20)
        const MIN_UNITS = 200;
        // @@NOTE: the log is written every FLUSH_EVERY POs (each flush costs 30 units) and before a restart / at the end
        const FLUSH_EVERY = 10;

        function pad(n) { return String(n).padStart(2, '0'); }

        // @@NOTE: wall clock in Irish time (Europe/London has the same offsets), as data_migration/oTWC_dm_runs.js
        function nowLocal() {
            var s = format.format({ value: new Date(), type: format.Type.DATETIME, timezone: format.Timezone.EUROPE_LONDON });
            return format.parse({ value: s, type: format.Type.DATETIME });
        }

        function timestamp() {
            var d = nowLocal();
            return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
        }

        class FileLog {
            constructor(fileId, dryRun) {
                this.buffer = [];
                this.fileId = fileId;
                if (!this.fileId) {
                    var d = nowLocal();
                    var name = `PO_FIX${dryRun ? '_DRYRUN' : ''}_${d.getFullYear()}.${pad(d.getMonth() + 1)}.${pad(d.getDate())}_${pad(d.getHours())}.${pad(d.getMinutes())}.log`;
                    this.fileId = file.create({
                        name: name,
                        fileType: file.Type.PLAINTEXT,
                        contents: `PO FIX - ${dryRun ? 'DRY RUN (nothing saved)' : 'REAL RUN'} - started ${timestamp()}\n`,
                        encoding: file.Encoding.UTF8,
                        folder: LOG_FOLDER
                    }).save();
                    core.logDebug('PO FIX', `Log file created: ${name} (${this.fileId})`);
                }
            }

            add(level, message) {
                // @@NOTE: one log line per entry: new lines / tabs in values (e.g. site fin status is free text) are flattened
                this.buffer.push(`${timestamp()}\t${level}\t${String(message).replace(/\r?\n/g, ' / ').replace(/\t/g, ' ')}`);
                if (level == 'ERROR') { core.logError('PO FIX', message); }
            }

            flush() {
                if (this.buffer.length == 0) { return; }
                var f = file.load({ id: this.fileId });
                this.buffer.forEach(line => { f.appendLine({ value: line }); });
                f.save();
                this.buffer = [];
            }
        }

        function execute(context) {
            var log = null;
            try {

                var p1 = runtime.getCurrentScript().getParameter({ name: PARAM_ID }) || '{}';
                core.logDebug('START', 'Starting: ' + p1);
                p1 = JSON.parse(p1);
                // @@NOTE: dry run unless explicitly turned off
                var dryRun = p1.dryRun !== false;

                log = new FileLog(p1.logFileId, dryRun);
                log.add('INFO', `---- ${p1.lastId ? 'RESUME after PO ' + p1.lastId : 'START'}${dryRun ? ' [DRY RUN]' : ''} - units: ${core.env.units()}`);

                var result = twcPoFix.run({
                    fromId: p1.lastId || 0,
                    dryRun: dryRun,
                    minUnits: MIN_UNITS,
                    totals: p1.totals,
                    log: (level, message) => { log.add(level, message); },
                    onProgress: (res, totals) => { if (totals.processed % FLUSH_EVERY == 0) { log.flush(); } }
                });

                var t = result.totals;
                var summary = `processed: ${t.processed} - saved: ${t.saved} - lines fixed${dryRun ? ' (to fix)' : ''}: ${t.linesFixed} - lines skipped: ${t.linesSkipped} - failed: ${t.failed}`;

                if (result.restart) {
                    log.add('INFO', `---- RESTART after PO ${result.restart.lastId} - so far ${summary}`);
                    log.flush();
                    core.logDebug('RESTART', `After PO ${result.restart.lastId} - ${summary}`);
                    task.create({
                        taskType: task.TaskType.SCHEDULED_SCRIPT,
                        scriptId: SCRIPT_ID,
                        deploymentId: DEPLOY_ID,
                        params: {
                            [PARAM_ID]: JSON.stringify({
                                dryRun: dryRun,
                                lastId: result.restart.lastId,
                                logFileId: log.fileId,
                                totals: t
                            })
                        }
                    }).submit();
                } else {
                    log.add('INFO', `---- DONE${dryRun ? ' [DRY RUN]' : ''} - ${summary}`);
                    log.flush();
                    core.logDebug('END', `Done - ${summary}`);
                }

            } catch (error) {
                core.logError('EXECUTE', error.message);
                try {
                    if (log) { log.add('ERROR', `EXECUTE: ${error.message}`); log.flush(); }
                } catch (e) { }
            }
        }

        return {
            execute: execute
        }
    });
