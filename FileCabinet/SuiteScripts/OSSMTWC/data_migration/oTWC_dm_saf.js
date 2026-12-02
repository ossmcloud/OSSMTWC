/**
 * @NApiVersion 2.1
 * @NModuleScope public
 */
// @@NOTE: Radix data migration: SAF import handler (SPEC_v1.2 §6.3, decisions of 2026-12-02)
//         steps (in order): saf, timeBlocks, crew, actions, actionLinks (import only); SAF Log is not migrated (user decision)
//         every child row resolves its SAF by Radix Id among all migrated SAFs (dry run: also the SAFs of the saf file)
//         records are created with their final status in one save (oTWC_saf_ue.js only emails on a status change, never on create)
//         SAF actions: only the EA back-link (EA 'SAF') is set, the EA status and the equipment are NOT touched (user decision)
//         @@IMPORTANT: needs the Radix fields (Radix Id / Radix Migrated / Radix Import Run) on SAF, SAF Action, SAF Crew and SAF Time Block
//                      (persistent objects regenerated), and 'Allow Override' on the SAF and SAF Action record numbering
define(['N/record', '../data/oTWC_saf.js', '../data/oTWC_safAction.js', '../data/oTWC_safCrew.js', '../data/oTWC_safTimeBlock.js', '../data/oTWC_equipAction.js', '../data/oTWC_utils.js',
    './oTWC_dm_config.js', './oTWC_dm_csv.js', './oTWC_dm_lookups.js'],
    (record, twcSaf, twcSafAction, twcSafCrew, twcSafTimeBlock, twcEqAction, twcUtils, dmConfig, dmCsv, dmLookups) => {

        const Result = dmConfig.Result;
        const Mode = dmConfig.Mode;
        const DRY_RUN_ID = '(dry run)';

        // ---------------------------------------------------------------------------------------------
        // source columns
        // ---------------------------------------------------------------------------------------------
        const C_SAF = {
            NEXUS_ID: 'Internal ID',
            RADIX_ID: 'RADIX SAF ID',
            STATUS: 'Status',
            STATUS_COMMENTS: 'Status Comments',
            SAF_ID: 'SAF ID',
            START_TIME_BLOCK: 'Start Time Block',
            END_TIME_BLOCK: 'End Time Block',
            SITE: 'Site',
            WORKS_END_DATE: 'Works End Date',
            TYPE: 'Type',
            PHOTO_CATEGORY: 'Photo Assessment Category',
            MAST_ACCESS: 'Mast Access',
            MAST_ACCESS_60M: 'Mast Access Above 60m',
            TL_BUILDING_ACCESS: 'TL Building Access',
            CRANE: 'Crane / Cherrypicker',
            ROOFTOP_ACCESS: 'Rooftop Access',
            ELECTRICAL_WORKS: 'Electrical Works',
            DRONE_SURVEY: 'Drone Survey',
            CUSTOMER: 'Customer',
            PRIMARY_CONTRACTOR: 'Primary Contractor',
            SUMMARY_OF_WORKS: 'Summary of Works',
            PLANNED_EQUIPMENT_WORK: 'Planned Equipment Work',
            PICW: 'PICW (RADIX Profile ID)',
            AUTHOR: 'SAF Author',
            PHOTOS_REQ_DELAY: 'Works Photos Req Delay',
            PHOTOS_REQUESTED: 'Completion Photos Requested',
            PHOTOS_RECEIVED: 'Completion Photos Received',
            COMPLETION_REVIEWER: 'Completion Reviewer',
            REVIEW_COMMENT: 'Review Comment',
            ACCOMMODATION: 'Accommodation',
            STRUCTURE: 'Structure',
            HEALTH_SAFETY: 'Health & Safety',
            METHOD_STATEMENT: 'Method Statement'
        }

        // @@NOTE: the Radix extract has 'SAF (RADIX ID' (no closing bracket) in the time blocks file: both spellings are accepted (user decision)
        const C_TB = {
            SAF: 'SAF (RADIX ID)',
            SAF_ALT: 'SAF (RADIX ID',
            BLOCK_DATE: 'Block Date',
            BLOCK: 'Block'
        }

        const C_CREW = {
            SAF: 'SAF (RADIX ID)',
            MEMBER: 'Member (Profile Radix ID)',
            ATTEND_AS: 'Attend As'
        }

        const C_ACT = {
            RADIX_ID: 'ID',
            SAF: 'SAF (RADIX ID)',
            EA: 'SAF-ACTION EA',
            STATUS: 'SAF-ACTION Status',
            COMPLETE: 'SAF-ACTION Complete',
            DETACH_REASON: 'Detach Reason',
            DETACH_COMMENT: 'Detach Comment'
        }

        // @@HARDCODED @@GO-LIVE :: infrastructure type internal ids (twcUtils INFRA_TYPE: Accommodation 1, Structure 2)
        const INFRA_ACCOMMODATION = 1;
        const INFRA_STRUCTURE = 2;

        // @@HARDCODED @@GO-LIVE :: time block option internal ids 1-4 (twcUtils SAF_TIME_BLOCK: 08-10, 10-12, 12-15, 15-18) = 'Block' 1-4 (user decision)
        const TIME_BLOCKS = [1, 2, 3, 4];

        // @@NOTE: NetSuite text field limits; longer values are cut with a warning
        const TEXT_LIMITS = { text: 300, textarea: 4000 };

        // ---------------------------------------------------------------------------------------------
        // helpers
        // ---------------------------------------------------------------------------------------------
        function txt(row, col) { return dmCsv.text(row[col]); }

        // @@NOTE: 'TWD5223 : Waterford' => site code TWD5223
        function siteCode(value) {
            return (value || '').split(':')[0].trim() || null;
        }

        function pad(n, len) { return String(n).padStart(len || 2, '0'); }

        function message(notes, warnings) {
            return notes.concat(warnings.map(w => { return `WARNING: ${w}`; })).join('; ');
        }

        function nexusIdCheck(row, column) {
            var nexusId = dmCsv.text(row[column]);
            if (nexusId) { throw new dmCsv.RowError(`${column}: row already linked to Nexus record ${nexusId}`); }
        }

        function duplicate(map, rid, ctx, recordType) {
            var existing = map.find(rid);
            if (existing.length == 0) { return null; }
            var msg = existing[0].run == ctx.runName ? 'duplicate in the file (or already created by this run before a restart)' : `already in Nexus${existing[0].run ? ' (run ' + existing[0].run + ')' : ''}`;
            return { result: Result.SKIPPED_DUPLICATE, radixId: rid, nsRecordType: recordType, nsId: existing.map(e => { return e.id; }).join('|'), message: msg };
        }

        // @@NOTE: cuts text values longer than the field allows (field type from the persistent FieldsInfo)
        function fit(B, values, warnings) {
            for (var k in B.FieldsInfo) {
                var info = B.FieldsInfo[k];
                var limit = TEXT_LIMITS[info.type];
                var value = values[info.name];
                if (!limit || typeof value != 'string' || value.length <= limit) { continue; }
                values[info.name] = value.substring(0, limit);
                warnings.push(`${k}: text cut to ${limit} characters (was ${value.length})`);
            }
        }

        // @@NOTE: noAutoName: auto-numbered record named by the script ('Allow Override' on the numbering): 'autoname' must be cleared before the name is set
        function create(B, values, rid, ctx, noAutoName) {
            var rec = record.create({ type: B.Type });
            if (noAutoName) { rec.setValue({ fieldId: 'autoname', value: false }); }
            for (var fieldId in values) {
                if (values[fieldId] === null || values[fieldId] === undefined) { continue; }
                rec.setValue({ fieldId: fieldId, value: values[fieldId] });
            }
            rec.setValue({ fieldId: B.Fields.RADIX_ID, value: rid });
            rec.setValue({ fieldId: B.Fields.RADIX_MIGRATED, value: true });
            rec.setValue({ fieldId: B.Fields.RADIX_IMPORT_RUN, value: ctx.runName });
            return rec.save({ enableSourcing: false, ignoreMandatoryFields: true });
        }

        // @@IMPORTANT: read back of an auto-numbered record: when NetSuite numbered it anyway the record is deleted (nothing points to it yet) and the row is an error
        function checkName(B, id, name, column, label) {
            var savedName = record.load({ type: B.Type, id: id }).getValue({ fieldId: 'name' });
            if (savedName == name) { return; }
            record.delete({ type: B.Type, id: id });
            throw new dmCsv.RowError(`${column}: NetSuite numbered the record ${savedName} instead of ${name} (record deleted): check 'Allow Override' on the ${label} record numbering and the 'autoname' field`);
        }

        function update(recordType, id, values) {
            record.submitFields({ type: recordType, id: id, values: values, options: { enableSourcing: false, ignoreMandatoryFields: true } });
        }

        // @@NOTE: the one record created by this run for a Radix Id (steps updating links only touch records of the run)
        function mine(map, rid, ctx, column) {
            var rows = map.find(rid).filter(e => { return e.run == ctx.runName; });
            if (rows.length > 1) { throw new dmCsv.RowError(`${column}: ${rows.length} records created by this run for '${rid}'`); }
            return rows[0] || null;
        }

        // @@NOTE: name = prefix + the digits of the Radix id (optional prefix to drop) padded; not numeric / too many digits = row error
        function nexusName(rid, column, prefix, digitsCount, dropPrefix) {
            var value = String(rid).trim();
            if (dropPrefix) { value = value.replace(dropPrefix, ''); }
            if (!/^\d+$/.test(value)) { throw new dmCsv.RowError(`${column}: '${rid}' is not a valid Radix id (number expected)`); }
            var digits = String(parseInt(value, 10));
            if (digits.length > digitsCount) { throw new dmCsv.RowError(`${column}: '${rid}' has more than ${digitsCount} digits`); }
            return prefix + digits.padStart(digitsCount, '0');
        }

        // @@NOTE: SAF Start / End Time Block (datetimetz): the file holds Irish wall clock time, stored with the same conversion the SAF page uses
        //         (twcUtils.parsesSAFDateTime) so migrated and portal SAFs show the same times
        function safDateTime(value, column) {
            var p = dmCsv.dateTime(value, column);
            if (!p) { return null; }
            return twcUtils.parsesSAFDateTime(`${p.y}/${pad(p.mo)}/${pad(p.dd)} ${pad(p.h)}:${pad(p.mi)}`);
        }

        function ymd(d) { return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`; }

        // @@NOTE: the Radix fields must exist (persistent objects regenerated) before anything runs
        function checkRadixFields() {
            [twcSaf, twcSafAction, twcSafCrew, twcSafTimeBlock].forEach(B => {
                if (!B.Fields.RADIX_ID || !B.Fields.RADIX_MIGRATED || !B.Fields.RADIX_IMPORT_RUN) {
                    throw new Error(`${B.Type}: Radix fields missing (create Radix Id / Radix Migrated / Radix Import Run and regenerate the persistent object)`);
                }
            });
        }

        // ---------------------------------------------------------------------------------------------
        // lookups: lists are loaded once per execution, record maps (by Radix Id) once per step
        // ---------------------------------------------------------------------------------------------
        function lists(ctx) {
            if (ctx.cache.safLists) { return ctx.cache.safLists; }
            checkRadixFields();
            var infraRows = dmLookups.runAll(`select id, name, custrecord_twc_infra_id as infraid, custrecord_twc_infra_site as site, custrecord_twc_infra_type as type from customrecord_twc_infra`);
            var infraBySite = {};
            infraRows.forEach(r => {
                var k = String(r.site);
                if (!infraBySite[k]) { infraBySite[k] = []; }
                infraBySite[k].push(r);
            });
            var L = {
                company: dmLookups.byName('company', 'customrecord_twc_company'),
                site: dmLookups.byName('site', 'customrecord_twc_site', { code: 'custrecord_twc_site_id' }, 'code'),
                // @@NOTE: profiles by Radix id (as the SRF import, SPEC Q17)
                profile: dmLookups.byName('profile', 'customrecord_twc_prof', { radixnum: 'custrecord_twc_prof_radix_entry_num' }, 'radixnum'),
                safStatus: dmLookups.byName('SAF status', 'customrecord_twc_saf_status'),
                // @@NOTE: construction SAF = type 'requires SRF' (the only types with SAF actions)
                safType: dmLookups.byName('SAF type', 'customrecord_twc_saf_type', { requiressrf: 'custrecord_twc_saf_type_require_srf' }),
                photoCategory: dmLookups.byName('photo assessment category', 'customrecord_twc_photo_assessment_cat'),
                actionStatus: dmLookups.byName('SAF action status', 'customrecord_twc_saf_action_status'),
                detachReason: dmLookups.byName('detach reason', 'customrecord_twc_saf_detach_reason'),
                // @@NOTE: names in use (ANNNNNN / ACNNNNNNN names of the migrated records must be free)
                safName: dmLookups.byName('SAF name', twcSaf.Type),
                actionName: dmLookups.byName('SAF action name', twcSafAction.Type),
                // @@NOTE: infrastructure matched on the name or the Infrastructure ID, any status (historic SAFs)
                infraByName: new dmLookups.LookupMap('infrastructure', infraRows, 'name'),
                infraById: new dmLookups.LookupMap('infrastructure', infraRows, 'infraid'),
                infraBySite: infraBySite
            };
            // @@NOTE: SAF type by internal id (construction check of the SAF actions)
            var typesById = {};
            Object.keys(L.safType.map).forEach(k => { L.safType.map[k].forEach(r => { typesById[String(r.id)] = r; }); });
            L.safType.byId = (id) => { return typesById[String(id)] || null; };
            ctx.cache.safLists = L;
            return L;
        }

        // @@NOTE: migrated records of a type by Radix Id, extra = additional select columns
        function radixMap(label, B, extra) {
            var F = B.Fields;
            return new dmLookups.LookupMap(label, dmLookups.runAll(`
                select  id, ${F.RADIX_ID} as radixid, ${F.RADIX_IMPORT_RUN} as run ${extra ? ', ' + extra : ''}
                from    ${B.Type}
                where   ${F.RADIX_ID} is not null
            `), 'radixid');
        }

        // @@NOTE: SAFs by Radix Id (with the type 'requires SRF' flag); children (withFile) in a dry run also accept the SAFs of the saf file
        //         map.fileRows (saf file row no. by Radix Id) lets resolveSaf() tell 'SAF row failed in step saf' from 'SAF not in the saf file'
        function safMap(ctx, withFile) {
            var F = twcSaf.Fields;
            var map = radixMap('SAF', twcSaf, `name, ${F.R_TYPE} as saftype`);
            if (withFile) {
                var L = lists(ctx);
                map.fileRows = {};
                ctx.loadFile('saf').forEach((r, i) => {
                    var rid = txt(r, C_SAF.RADIX_ID);
                    if (!rid) { return; }
                    // @@NOTE: same row no. as the run log (header is line 1)
                    if (!map.fileRows[dmCsv.key(rid)]) { map.fileRows[dmCsv.key(rid)] = i + 2; }
                    if (!ctx.dryRun || map.find(rid).length > 0) { return; }
                    var type = L.safType.find(txt(r, C_SAF.TYPE));
                    map.add(rid, { id: DRY_RUN_ID, radixid: rid, name: null, saftype: type.length == 1 ? type[0].id : null, run: ctx.runName });
                });
            }
            return map;
        }

        // @@NOTE: the SAF row of a child (time block, crew, action); a SAF that is in the saf file but not in Nexus failed (or was skipped) in step saf
        function resolveSaf(ctx, safRid, column) {
            var map = ctx.maps.saf;
            var rowNo = map.fileRows ? map.fileRows[dmCsv.key(safRid)] : null;
            if (safRid && rowNo && map.find(safRid).length == 0) {
                throw new dmCsv.RowError(`${column}: SAF '${safRid}' is in the SAF file (row ${rowNo}) but was not created: see the error of that row in step saf`);
            }
            return map.resolveRow(safRid, column);
        }

        // @@NOTE: step prepare: lists + the record maps the step needs (fresh per step)
        function prepare(maps) {
            return (ctx) => {
                lists(ctx);
                ctx.maps = {};
                for (var k in maps) { ctx.maps[k] = maps[k](ctx); }
            };
        }

        // ---------------------------------------------------------------------------------------------
        // step 'saf'
        // ---------------------------------------------------------------------------------------------
        function safRadixId(row) { return txt(row, C_SAF.RADIX_ID); }

        // @@NOTE: infrastructure of the SAF site by name / Infrastructure ID and type
        function resolveInfra(L, value, column, siteId, type, typeLabel) {
            var matches = L.infraByName.find(value).concat(L.infraById.find(value));
            var seen = {};
            matches = matches.filter(r => {
                if (seen[r.id]) { return false; }
                seen[r.id] = true;
                return String(r.site) == String(siteId) && Number(r.type) == type;
            });
            if (matches.length == 0) { throw new dmCsv.RowError(`${column}: no ${typeLabel} '${value}' on the SAF site`); }
            if (matches.length > 1) { throw new dmCsv.RowError(`${column}: ${matches.length} ${typeLabel} records '${value}' on the SAF site (ids: ${matches.map(m => { return m.id; }).join(', ')})`); }
            return matches[0].id;
        }

        function processSaf(row, ctx) {
            var L = lists(ctx);
            var M = ctx.maps;
            var F = twcSaf.Fields;
            var C = C_SAF;
            var rid = dmCsv.required(safRadixId(row), C.RADIX_ID);
            nexusIdCheck(row, C.NEXUS_ID);
            var dup = duplicate(M.saf, rid, ctx, twcSaf.Type);
            if (dup) { return dup; }

            var get = dmCsv.collector();
            var warnings = [];
            var v = {};
            var t = (col) => { return txt(row, col); };
            var date = (col) => { return get(() => { return dmCsv.date(row[col], col); }); };
            var bool = (col) => { return get(() => { return dmCsv.bool(row[col], col); }); };
            var profile = (col) => { return get(() => { return L.profile.resolve(t(col), col); }); };

            // @@NOTE: name ANNNNNN from the Radix SAF ID, never auto-generated by NetSuite (user decision)
            var name = get(() => {
                var n = nexusName(rid, C.RADIX_ID, 'A', 6);
                var taken = L.safName.find(n);
                if (taken.length > 0) { throw new dmCsv.RowError(`${C.RADIX_ID}: name ${n} already used by SAF ${taken.map(e => { return e.id; }).join(', ')}`); }
                return n;
            });
            v[F.NAME] = name;
            v[F.STATUS] = get(() => { return L.safStatus.resolve(dmCsv.required(t(C.STATUS), C.STATUS), C.STATUS); });
            v[F.STATUS_COMMENTS] = t(C.STATUS_COMMENTS);
            v[F.SAF_ID] = t(C.SAF_ID);
            v[F.START_TIME_BLOCK] = get(() => { return safDateTime(row[C.START_TIME_BLOCK], C.START_TIME_BLOCK); });
            v[F.END_TIME_BLOCK] = get(() => { return safDateTime(row[C.END_TIME_BLOCK], C.END_TIME_BLOCK); });
            var code = siteCode(t(C.SITE));
            v[F.SITE] = get(() => { return L.site.resolve(dmCsv.required(code, C.SITE), C.SITE); });
            v[F.WORKS_END_DATE] = date(C.WORKS_END_DATE);
            v[F.R_TYPE] = get(() => { return L.safType.resolve(dmCsv.required(t(C.TYPE), C.TYPE), C.TYPE); });
            v[F.PHOTO_ASSESSMENT_CATEGORY] = get(() => { return L.photoCategory.resolve(t(C.PHOTO_CATEGORY), C.PHOTO_CATEGORY); });
            v[F.MAST_ACCESS] = bool(C.MAST_ACCESS);
            v[F.MAST_ACCESS_ABOVE_60M] = bool(C.MAST_ACCESS_60M);
            v[F.TL_BUILDING_ACCESS] = bool(C.TL_BUILDING_ACCESS);
            v[F.CRANE__CHERRYPICKER] = bool(C.CRANE);
            v[F.ROOFTOP_ACCESS] = bool(C.ROOFTOP_ACCESS);
            v[F.ELECTRICAL_WORKS] = bool(C.ELECTRICAL_WORKS);
            v[F.DRONE_SURVEY] = bool(C.DRONE_SURVEY);
            // @@NOTE: no accreditation check on the companies (historic data, user decision)
            v[F.CUSTOMER] = get(() => { return L.company.resolve(t(C.CUSTOMER), C.CUSTOMER); });
            v[F.PRIMARY_CONTRACTOR] = get(() => { return L.company.resolve(t(C.PRIMARY_CONTRACTOR), C.PRIMARY_CONTRACTOR); });
            v[F.SUMMARY_OF_WORKS] = t(C.SUMMARY_OF_WORKS);
            v[F.PICW] = profile(C.PICW);
            v[F.SAF_AUTHOR] = profile(C.AUTHOR);
            v[F.WORKS_PHOTOS_REQ_DELAY] = get(() => { return dmCsv.integer(row[C.PHOTOS_REQ_DELAY], C.PHOTOS_REQ_DELAY); });
            v[F.COMPLETION_PHOTOS_REQUESTED] = date(C.PHOTOS_REQUESTED);
            v[F.COMPLETION_PHOTOS_RECEIVED] = date(C.PHOTOS_RECEIVED);
            v[F.COMPLETION_REVIEWER] = profile(C.COMPLETION_REVIEWER);
            v[F.REVIEW_COMMENT] = t(C.REVIEW_COMMENT);

            // @@NOTE: Accommodation: empty = empty, else by name on the SAF site (not found = error)
            //         Structure: by name on the SAF site (not found = error); empty = the only structure of the site (0 or 2+ = error) (user decisions)
            if (v[F.SITE]) {
                if (t(C.ACCOMMODATION)) { v[F.ACCOMMODATION] = get(() => { return resolveInfra(L, t(C.ACCOMMODATION), C.ACCOMMODATION, v[F.SITE], INFRA_ACCOMMODATION, 'accommodation'); }); }
                if (t(C.STRUCTURE)) {
                    v[F.STRUCTURE] = get(() => { return resolveInfra(L, t(C.STRUCTURE), C.STRUCTURE, v[F.SITE], INFRA_STRUCTURE, 'structure'); });
                } else {
                    v[F.STRUCTURE] = get(() => {
                        var structures = (L.infraBySite[String(v[F.SITE])] || []).filter(r => { return Number(r.type) == INFRA_STRUCTURE; });
                        if (structures.length != 1) { throw new dmCsv.RowError(`${C.STRUCTURE}: empty and the site ${code} has ${structures.length} structures${structures.length > 1 ? ' (' + structures.map(s => { return s.infraid || s.name; }).join(', ') + ')' : ''}: one is needed`); }
                        return structures[0].id;
                    });
                }
            }

            // @@NOTE: not migrated (user decision): documents are phase 2, Planned Equipment Work ignored
            [C.PLANNED_EQUIPMENT_WORK, C.HEALTH_SAFETY, C.METHOD_STATEMENT].forEach(col => {
                if (t(col)) { warnings.push(`${col}: not migrated, value '${t(col)}' ignored`); }
            });

            if (get.errors.length > 0) { throw new dmCsv.RowError(get.errors.join('; ')); }
            fit(twcSaf, v, warnings);

            if (ctx.dryRun) {
                L.safName.add(name, { id: DRY_RUN_ID, name: name });
                return { result: Result.VALID, radixId: rid, nsRecordType: twcSaf.Type, message: message([`name ${name}`], warnings) };
            }
            // @@IMPORTANT: auto-numbered record with 'Allow Override': 'autoname' must be cleared or NetSuite ignores the name
            var id = create(twcSaf, v, rid, ctx, true);
            checkName(twcSaf, id, name, C.RADIX_ID, 'SAF');
            M.saf.add(rid, { id: id, radixid: rid, name: name, run: ctx.runName });
            L.safName.add(name, { id: id, name: name });
            return { result: Result.CREATED, radixId: rid, nsRecordType: twcSaf.Type, nsId: id, message: message([`name ${name}`], warnings) };
        }

        // ---------------------------------------------------------------------------------------------
        // step 'timeBlocks': Radix Id = {safRid}-{yyyymmdd}-{block} (SPEC §2)
        // ---------------------------------------------------------------------------------------------
        function tbSafRid(row) { return txt(row, C_TB.SAF) || txt(row, C_TB.SAF_ALT); }

        function tbRadixId(row) {
            var safRid = tbSafRid(row);
            var block = txt(row, C_TB.BLOCK);
            var d = null;
            try { d = dmCsv.date(row[C_TB.BLOCK_DATE], C_TB.BLOCK_DATE); } catch (error) { d = null; }
            return safRid && d && block ? `${safRid}-${ymd(d)}-${block}` : null;
        }

        function processTimeBlock(row, ctx) {
            var M = ctx.maps;
            var F = twcSafTimeBlock.Fields;
            var C = C_TB;
            var safRid = dmCsv.required(tbSafRid(row), C.SAF);
            var get = dmCsv.collector();
            var blockDate = get(() => { return dmCsv.required(dmCsv.date(row[C.BLOCK_DATE], C.BLOCK_DATE), C.BLOCK_DATE); });
            var block = get(() => {
                var b = dmCsv.required(dmCsv.integer(row[C.BLOCK], C.BLOCK), C.BLOCK);
                if (TIME_BLOCKS.indexOf(b) < 0) { throw new dmCsv.RowError(`${C.BLOCK}: '${b}' is not a time block (1-4)`); }
                return b;
            });
            if (get.errors.length > 0) { throw new dmCsv.RowError(get.errors.join('; ')); }
            var rid = `${safRid}-${ymd(blockDate)}-${block}`;
            var dup = duplicate(M.tb, rid, ctx, twcSafTimeBlock.Type);
            if (dup) { return dup; }

            var saf = resolveSaf(ctx, safRid, C.SAF);
            var v = {};
            v[F.SAF] = saf.id;
            v[F.BLOCK_DATE] = blockDate;
            v[F.BLOCK] = block;

            if (ctx.dryRun) {
                M.tb.add(rid, { id: DRY_RUN_ID, radixid: rid, run: ctx.runName });
                return { result: Result.VALID, radixId: rid, nsRecordType: twcSafTimeBlock.Type, message: '' };
            }
            var id = create(twcSafTimeBlock, v, rid, ctx);
            M.tb.add(rid, { id: id, radixid: rid, run: ctx.runName });
            return { result: Result.CREATED, radixId: rid, nsRecordType: twcSafTimeBlock.Type, nsId: id, message: '' };
        }

        // ---------------------------------------------------------------------------------------------
        // step 'crew': Radix Id = {safRid}-{profileRid} (SPEC §2)
        // ---------------------------------------------------------------------------------------------
        function crewRadixId(row) {
            var safRid = txt(row, C_CREW.SAF);
            var member = txt(row, C_CREW.MEMBER);
            return safRid && member ? `${safRid}-${member}` : null;
        }

        function processCrew(row, ctx) {
            var L = lists(ctx);
            var M = ctx.maps;
            var F = twcSafCrew.Fields;
            var C = C_CREW;
            var safRid = dmCsv.required(txt(row, C.SAF), C.SAF);
            var memberRid = dmCsv.required(txt(row, C.MEMBER), C.MEMBER);
            var rid = `${safRid}-${memberRid}`;
            var dup = duplicate(M.crew, rid, ctx, twcSafCrew.Type);
            if (dup) { return dup; }

            var get = dmCsv.collector();
            var warnings = [];
            var v = {};
            var saf = get(() => { return resolveSaf(ctx, safRid, C.SAF); });
            v[F.SAF] = saf ? saf.id : null;
            v[F.MEMBER] = get(() => { return L.profile.resolve(memberRid, C.MEMBER); });
            v[F.ATTEND_AS] = txt(row, C.ATTEND_AS);
            if (get.errors.length > 0) { throw new dmCsv.RowError(get.errors.join('; ')); }
            fit(twcSafCrew, v, warnings);

            if (ctx.dryRun) {
                M.crew.add(rid, { id: DRY_RUN_ID, radixid: rid, run: ctx.runName });
                return { result: Result.VALID, radixId: rid, nsRecordType: twcSafCrew.Type, message: message([], warnings) };
            }
            var id = create(twcSafCrew, v, rid, ctx);
            M.crew.add(rid, { id: id, radixid: rid, run: ctx.runName });
            return { result: Result.CREATED, radixId: rid, nsRecordType: twcSafCrew.Type, nsId: id, message: message([], warnings) };
        }

        // ---------------------------------------------------------------------------------------------
        // step 'actions' (construction SAFs only)
        // ---------------------------------------------------------------------------------------------
        function actionRadixId(row) { return txt(row, C_ACT.RADIX_ID); }

        function isDetached(L, statusId) {
            var detached = L.actionStatus.find('Detached');
            return detached.length == 1 && String(detached[0].id) == String(statusId);
        }

        function processAction(row, ctx) {
            var L = lists(ctx);
            var M = ctx.maps;
            var F = twcSafAction.Fields;
            var C = C_ACT;
            var rid = dmCsv.required(actionRadixId(row), C.RADIX_ID);
            var dup = duplicate(M.action, rid, ctx, twcSafAction.Type);
            if (dup) { return dup; }

            var get = dmCsv.collector();
            var warnings = [];
            var v = {};
            var t = (col) => { return txt(row, col); };

            // @@NOTE: name ACNNNNNNN from the Radix ID (SFAC- dropped), never auto-generated by NetSuite (user decision)
            var name = get(() => {
                var n = nexusName(rid, C.RADIX_ID, 'AC', 7, /^SFAC\s*-?\s*/i);
                var taken = L.actionName.find(n);
                if (taken.length > 0) { throw new dmCsv.RowError(`${C.RADIX_ID}: name ${n} already used by SAF action ${taken.map(e => { return e.id; }).join(', ')}`); }
                return n;
            });
            v[F.NAME] = name;
            // @@NOTE: SAF actions belong to construction SAFs only: another SAF type = row error (user decision)
            var saf = get(() => {
                var s = resolveSaf(ctx, dmCsv.required(t(C.SAF), C.SAF), C.SAF);
                var type = s && s.saftype ? L.safType.byId(s.saftype) : null;
                if (s && (!type || (type.requiressrf !== 'T' && type.requiressrf !== true))) { throw new dmCsv.RowError(`${C.SAF}: SAF '${t(C.SAF)}' is not a construction SAF (its type has no SRF), it cannot have actions`); }
                return s;
            });
            v[F.SAF] = saf ? saf.id : null;
            v[F.SAF_ACTION_STATUS] = get(() => { return L.actionStatus.resolve(dmCsv.required(t(C.STATUS), C.STATUS), C.STATUS); });
            // @@NOTE: 'SAF-ACTION Complete' is a date in Radix, a checkbox in Nexus: checked when a date is given (user decision)
            v[F.SAF_ACTION_COMPLETE] = !!get(() => { return dmCsv.date(row[C.COMPLETE], C.COMPLETE); });
            v[F.DETACH_REASON] = get(() => { return L.detachReason.resolve(t(C.DETACH_REASON), C.DETACH_REASON); });
            v[F.DETACH_COMMENT] = t(C.DETACH_COMMENT);
            var detached = v[F.SAF_ACTION_STATUS] && isDetached(L, v[F.SAF_ACTION_STATUS]);

            // @@NOTE: EA by Radix Id (EQAC-...); an EA already linked to another SAF = row error (user decision)
            //         detached actions do not hold the EA (as in Nexus: detaching clears the EA 'SAF'), so they are not checked
            var eaRid = t(C.EA);
            var ea = get(() => { return M.ea.resolveRow(dmCsv.required(eaRid, C.EA), C.EA); });
            v[F.SAF_ACTION_EA] = ea ? ea.id : null;
            if (ea && saf && !detached) {
                get(() => {
                    var linked = ea.saf && String(ea.saf) != String(saf.id) ? ea.saf_name || ea.saf : null;
                    if (linked) { throw new dmCsv.RowError(`${C.EA}: equipment action ${eaRid} is already linked to SAF ${linked}`); }
                    var claim = M.claimed[String(ea.id)];
                    if (claim && claim.saf != String(saf.id)) { throw new dmCsv.RowError(`${C.EA}: equipment action ${eaRid} is already used by SAF action ${claim.rid} of this run (another SAF)`); }
                });
            }

            if (get.errors.length > 0) { throw new dmCsv.RowError(get.errors.join('; ')); }
            fit(twcSafAction, v, warnings);
            var claimIt = () => { if (!detached) { M.claimed[String(ea.id)] = { saf: String(saf.id), rid: rid }; } };

            if (ctx.dryRun) {
                M.action.add(rid, { id: DRY_RUN_ID, radixid: rid, run: ctx.runName });
                L.actionName.add(name, { id: DRY_RUN_ID, name: name });
                claimIt();
                return { result: Result.VALID, radixId: rid, nsRecordType: twcSafAction.Type, message: message([`name ${name}`], warnings) };
            }
            var id = create(twcSafAction, v, rid, ctx, true);
            checkName(twcSafAction, id, name, C.RADIX_ID, 'SAF action');
            M.action.add(rid, { id: id, radixid: rid, run: ctx.runName, saf: v[F.SAF], ea: v[F.SAF_ACTION_EA], status: v[F.SAF_ACTION_STATUS] });
            L.actionName.add(name, { id: id, name: name });
            claimIt();
            return { result: Result.CREATED, radixId: rid, nsRecordType: twcSafAction.Type, nsId: id, message: message([`name ${name}`], warnings) };
        }

        // ---------------------------------------------------------------------------------------------
        // step 'actionLinks' (import only): EA 'SAF' = the SAF of the action (not for detached actions)
        // ---------------------------------------------------------------------------------------------
        function processActionLink(row, ctx) {
            var L = lists(ctx);
            var M = ctx.maps;
            var rid = actionRadixId(row);
            if (!rid) { return { result: Result.SKIPPED, message: 'no SAF action ID' }; }
            var action = mine(M.action, rid, ctx, C_ACT.RADIX_ID);
            if (!action) { return { result: Result.SKIPPED, radixId: rid, message: 'SAF action not created by this run' }; }
            if (isDetached(L, action.status)) { return { result: Result.SKIPPED, radixId: rid, nsRecordType: twcSafAction.Type, nsId: action.id, message: 'detached: EA not linked' }; }
            if (!action.ea || !action.saf) { return { result: Result.SKIPPED, radixId: rid, nsRecordType: twcSafAction.Type, nsId: action.id, message: 'no EA / SAF' }; }
            update(twcEqAction.Type, action.ea, { [twcEqAction.Fields.EA_SAF]: action.saf });
            return { result: Result.UPDATED, radixId: rid, nsRecordType: twcEqAction.Type, nsId: action.ea, message: `EA SAF = ${action.saf}` };
        }

        // ---------------------------------------------------------------------------------------------
        // handler
        // ---------------------------------------------------------------------------------------------
        const SAF_MAP = (ctx) => { return safMap(ctx, false); };
        const SAF_MAP_CHILD = (ctx) => { return safMap(ctx, true); };
        const TB_MAP = (ctx) => { return radixMap('SAF time block', twcSafTimeBlock); };
        const CREW_MAP = (ctx) => { return radixMap('SAF crew', twcSafCrew); };
        const ACTION_MAP = (ctx) => {
            var F = twcSafAction.Fields;
            return radixMap('SAF action', twcSafAction, `${F.SAF} as saf, ${F.SAF_ACTION_EA} as ea, ${F.SAF_ACTION_STATUS} as status`);
        };
        const EA_MAP = (ctx) => {
            var F = twcEqAction.Fields;
            return radixMap('equipment action', twcEqAction, `${F.EA_SAF} as saf, BUILTIN.DF(${F.EA_SAF}) as saf_name`);
        };
        // @@NOTE: EAs held by the (not detached) SAF actions of this run, so two actions of different SAFs cannot take the same EA (restart safe)
        const CLAIMED_MAP = (ctx) => {
            var F = twcSafAction.Fields;
            var claimed = {};
            if (ctx.dryRun) { return claimed; }
            dmLookups.runAll(`
                select  ${F.SAF_ACTION_EA} as ea, ${F.SAF} as saf, ${F.RADIX_ID} as radixid, ${F.SAF_ACTION_STATUS} as status
                from    ${twcSafAction.Type}
                where   ${F.RADIX_IMPORT_RUN} = ?
                and     ${F.SAF_ACTION_EA} is not null
            `, [ctx.runName]).forEach(r => {
                if (isDetached(lists(ctx), r.status)) { return; }
                claimed[String(r.ea)] = { saf: String(r.saf), rid: r.radixid };
            });
            return claimed;
        };

        const EA = twcEqAction.Fields;

        return {
            type: 'SAF',
            label: 'SAF Full',
            files: [
                { key: 'saf', label: 'SAF', required: true, requiredColumns: [C_SAF.RADIX_ID, C_SAF.STATUS, C_SAF.SITE, C_SAF.TYPE] },
                // @@NOTE: the SAF column is not listed as required: it has two accepted spellings (checked per row)
                { key: 'saf_time_blocks', label: 'SAF Time Blocks', required: false, requiredColumns: [C_TB.BLOCK_DATE, C_TB.BLOCK] },
                { key: 'saf_crew', label: 'SAF Crew', required: false, requiredColumns: [C_CREW.SAF, C_CREW.MEMBER] },
                { key: 'saf_actions', label: 'SAF Actions (construction SAFs only)', required: false, requiredColumns: [C_ACT.RADIX_ID, C_ACT.SAF, C_ACT.EA, C_ACT.STATUS] }
            ],
            steps: [
                { key: 'saf', file: 'saf', modes: [Mode.IMPORT, Mode.DRYRUN], radixId: safRadixId, prepare: prepare({ saf: SAF_MAP }), process: processSaf },
                { key: 'timeBlocks', file: 'saf_time_blocks', modes: [Mode.IMPORT, Mode.DRYRUN], radixId: tbRadixId, prepare: prepare({ saf: SAF_MAP_CHILD, tb: TB_MAP }), process: processTimeBlock },
                { key: 'crew', file: 'saf_crew', modes: [Mode.IMPORT, Mode.DRYRUN], radixId: crewRadixId, prepare: prepare({ saf: SAF_MAP_CHILD, crew: CREW_MAP }), process: processCrew },
                { key: 'actions', file: 'saf_actions', modes: [Mode.IMPORT, Mode.DRYRUN], radixId: actionRadixId, prepare: prepare({ saf: SAF_MAP_CHILD, action: ACTION_MAP, ea: EA_MAP, claimed: CLAIMED_MAP }), process: processAction },
                { key: 'actionLinks', file: 'saf_actions', modes: [Mode.IMPORT], radixId: actionRadixId, prepare: prepare({ action: ACTION_MAP }), process: processActionLink }
            ],
            // @@NOTE: roll-back order: children first; the EAs (SRF import) only get their 'SAF' cleared when it points to a SAF of this run
            cleanup: [
                { recordType: twcEqAction.Type, clearOnly: true, clearFields: [EA.EA_SAF], where: `${EA.EA_SAF} in (select x.id from ${twcSaf.Type} x where x.${twcSaf.Fields.RADIX_IMPORT_RUN} = ?)` },
                { recordType: twcSafAction.Type, runField: twcSafAction.Fields.RADIX_IMPORT_RUN },
                { recordType: twcSafCrew.Type, runField: twcSafCrew.Fields.RADIX_IMPORT_RUN },
                { recordType: twcSafTimeBlock.Type, runField: twcSafTimeBlock.Fields.RADIX_IMPORT_RUN },
                { recordType: twcSaf.Type, runField: twcSaf.Fields.RADIX_IMPORT_RUN }
            ]
        }
    });
