/**
 * @NApiVersion 2.1
 * @NModuleScope public
 */
// @@NOTE: Radix data migration: builds the SRF workflow of a Radix migrated SRF (the SRF import creates no workflow, SPEC Q14)
//         used by the data migration import type 'SRF Workflow' (data_migration/oTWC_dm_srfWorkflow.js) and by the 'Build Workflow' button on the SRF page (power users)
//         the workflow is created as oTWC_srfWorkflowEngine.js initWorkFlow does (same stages, same order) and positioned at the current SRF status:
//           - a stage 'status to' is applied when the stage becomes In Progress (same as the engine / workflow UI)
//           - feedback loops: current iteration only (base set = iteration n-1, one loop set = iteration n)
//           - review checks from the migrated SRF Review of the iteration: done (passed or comments) => Completed, else Not Required (past the review) / In Progress (under review)
//         nothing else is changed: the SRF, the reviews, the equipment and the equipment actions stay as migrated
//         SDS: from Licence Requested on, the SDS header is created when the SRF has none (NO SDS items: there is no source for them yet)
//         @@IMPORTANT: the stages are recognised by their flags / 'status to' / form fields, never by internal id (see stageRole)
define(['SuiteBundles/Bundle 548734/O/core.js', 'SuiteBundles/Bundle 548734/O/core.sql.js', 'SuiteBundles/Bundle 548734/O/data/rec.utils.js',
    '../data/oTWC_utils.js', '../data/oTWC_srf.js', '../data/oTWC_srfReview.js', '../data/oTWC_srfWorkflow.js', '../data/oTWC_srfWorkflowItem.js', '../data/oTWC_sds.js', '../data/oTWC_company.js',
    './oTWC_srfWorkflowEngine.js', './oTWC_sdsEngine.js'],
    (core, coreSql, recu, twcUtils, twcSrf, twcSrfReview, twcSrfWorkflow, twcSrfWorkflowItem, twcSds, twcCompany, twcSrfWorkflowEngine, twcSdsEngine) => {

        const WS = twcSrfWorkflowEngine.WorkflowStatus;
        const S = twcUtils.SrfStatus;
        const NOTES_PREFIX = 'Radix migration: ';
        const WS_NAME = { [WS.NEW]: 'New', [WS.IN_PROGRESS]: 'In Progress', [WS.COMPLETED]: 'Completed', [WS.CANCELLED]: 'Cancelled', [WS.NOT_REQUIRED]: 'Not Required' };

        // @@NOTE: SRF statuses that get a workflow (Draft: created on submit, Completed / Cancelled: not migrated with a workflow, user decision)
        const ALLOWED_STATUS = [S.Submitted, S.UnderReview, S.FeedbackIssued, S.Resubmitted, S.SRFApproved, S.LicenceRequested, S.LicenceIssued, S.LicenceSigned, S.LicenceExecuted];
        // @@NOTE: SRF statuses from which an SDS must exist (created as Draft, Current when the licence is executed)
        const SDS_STATUS = [S.LicenceRequested, S.LicenceIssued, S.LicenceSigned, S.LicenceExecuted];

        // @@NOTE: stage roles and their position on the main path (rank): a stage before the target is Completed, the target In Progress, the ones after New
        const ROLE = {
            SUBMITTED: { key: 'SUBMITTED', rank: 0 },
            RESUBMIT_REVIEW: { key: 'RESUBMIT_REVIEW', rank: 1 },
            INITIAL_REVIEW: { key: 'INITIAL_REVIEW', rank: 1 },
            CHECK: { key: 'CHECK', rank: 2 },
            TL_DRAWING: { key: 'TL_DRAWING', rank: null },
            RESPONSE: { key: 'RESPONSE', rank: 3 },
            FEEDBACK: { key: 'FEEDBACK', rank: 3.5 },
            LIC_REQUESTED: { key: 'LIC_REQUESTED', rank: 4 },
            PRODUCED: { key: 'PRODUCED', rank: 5 },
            REVIEWED: { key: 'REVIEWED', rank: 6 },
            SIGNED: { key: 'SIGNED', rank: 7 },
            EXECUTED: { key: 'EXECUTED', rank: 8 },
            COMPLETED: { key: 'COMPLETED', rank: 9 }
        };
        // @@NOTE: roles that must exist in the stage configuration
        const REQUIRED_ROLES = ['SUBMITTED', 'INITIAL_REVIEW', 'CHECK', 'RESPONSE', 'FEEDBACK', 'LIC_REQUESTED', 'PRODUCED', 'SIGNED', 'EXECUTED', 'COMPLETED'];

        function isT(value) { return value === true || value == 'T'; }
        function str(value) { return (value === null || value === undefined) ? '' : String(value).trim(); }

        // @@NOTE: working days (no weekends), same as oTWC_srfWorkflowEngine.js addWorkingDays; dates as 'YYYY-MM-DD'
        function toYmd(d) { return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; }
        function addWorkingDays(ymd, days) {
            var p = ymd.split('-');
            var d = new Date(parseInt(p[0], 10), parseInt(p[1], 10) - 1, parseInt(p[2], 10));
            var added = 0;
            while (added < (days || 0)) {
                d.setDate(d.getDate() + 1);
                if (d.getDay() != 0 && d.getDay() != 6) { added++; }
            }
            return toYmd(d);
        }

        function parseForm(form) {
            if (!form) { return null; }
            try { return JSON.parse(form); } catch (e) { return null; }
        }

        // @@NOTE: the SRF date fields a stage form writes (fields of the SRF record, or 'customrecord_twc_srf-field' on another record form)
        function srfDateFields(form) {
            if (!form || !Array.isArray(form.fields)) { return []; }
            return form.fields.filter(f => {
                if (str(f.type).toLowerCase() != 'date') { return false; }
                return form.record == twcSrf.Type || str(f.id).startsWith(`${twcSrf.Type}-`);
            }).map(f => { return str(f.id).replace(`${twcSrf.Type}-`, ''); });
        }

        // @@NOTE: the review record text fields of a check form (comments): a check with comments was done even if not passed
        function reviewTextFields(form) {
            if (!form || form.record != twcSrfReview.Type || !Array.isArray(form.fields)) { return []; }
            return form.fields.filter(f => { return str(f.type).toLowerCase() == 'textarea' && str(f.id).startsWith('custrecord'); }).map(f => { return f.id; });
        }

        function stageRole(stage) {
            var status = parseInt(stage.status_to) || null;
            if (isT(stage.is_review)) { return ROLE.CHECK; }
            if (isT(stage.pick)) { return ROLE.RESPONSE; }
            if (isT(stage.is_last)) { return ROLE.COMPLETED; }
            if (isT(stage.is_loop) && isT(stage.no_create)) { return ROLE.RESUBMIT_REVIEW; }
            if (status == S.Submitted) { return ROLE.SUBMITTED; }
            if (status == S.UnderReview) { return ROLE.INITIAL_REVIEW; }
            if (status == S.FeedbackIssued) { return ROLE.FEEDBACK; }
            if (status == S.SRFApproved) { return ROLE.LIC_REQUESTED; }
            if (status == S.LicenceRequested) { return ROLE.PRODUCED; }
            if (status == S.LicenceIssued) { return ROLE.SIGNED; }
            if (status == S.LicenceSigned) { return ROLE.EXECUTED; }
            var dates = srfDateFields(stage.formJson);
            if (dates.indexOf(twcSrf.Fields.TL_DRAWING_UPLOADED) >= 0) { return ROLE.TL_DRAWING; }
            if (dates.indexOf(twcSrf.Fields.LICENCE_PACK_REVIEWED) >= 0) { return ROLE.REVIEWED; }
            return null;
        }

        // @@NOTE: base set = what initWorkFlow creates (order by step number, sequence number, 'do not create' skipped)
        //         loop set = what initWorkFlow creates on a re-submission (loop stages by sequence number)
        function loadStages() {
            var stages = coreSql.run(`
                select  id, name, custrecord_twc_srf_wks_step_no as step_no, custrecord_twc_srf_wks_seq_no as seq_no,
                        custrecord_twc_srf_wks_status_to as status_to, custrecord_twc_srf_wks_hide as is_hidden, custrecord_twc_srf_wks_loop as is_loop,
                        custrecord_twc_srf_wks_is_review as is_review, custrecord_twc_srf_wks_is_last as is_last, custrecord_twc_srf_wks_no_create as no_create,
                        custrecord_twc_srf_wks_next_pick as pick, custrecord_twc_srf_wks_is_review_passf as passf,
                        custrecord_twc_srf_wks_plan_delta_days as delta_days, custrecord_twc_srf_wks_form as form_data
                from    customrecord_twc_srf_wks
            `);
            var errors = [];
            stages.forEach(s => {
                s.formJson = parseForm(s.form_data);
                s.role = stageRole(s);
                if (!s.role) { errors.push(`stage ${s.id} '${s.name}' not recognised`); }
            });
            if (errors.length > 0) { throw new Error(`SRF workflow stages: ${errors.join('; ')}`); }
            REQUIRED_ROLES.forEach(r => {
                if (!stages.find(s => { return s.role.key == r; })) { throw new Error(`SRF workflow stages: no stage found for ${r}`); }
            });

            const cmp = (a, b) => { return a < b ? -1 : (a > b ? 1 : 0); };
            var base = stages.filter(s => { return !isT(s.no_create); })
                .sort((a, b) => { return cmp(str(a.step_no), str(b.step_no)) || cmp(parseInt(a.seq_no) || 0, parseInt(b.seq_no) || 0); });
            var loop = stages.filter(s => { return isT(s.is_loop); })
                .sort((a, b) => { return cmp(parseInt(a.seq_no) || 0, parseInt(b.seq_no) || 0); });
            return { base: base, loop: loop };
        }

        function loadSrf(srfId) {
            var srf = coreSql.first(`
                select  id, name, ${twcSrf.Fields.SRF_STATUS} as status, BUILTIN.DF(${twcSrf.Fields.SRF_STATUS}) as status_name,
                        ${twcSrf.Fields.RADIX_MIGRATED} as radix_migrated, ${twcSrf.Fields.FEEDBACK_LOOP_ITERATIONS} as iterations,
                        ${twcSrf.Fields.SITE} as site, ${twcSrf.Fields.CUSTOMER} as customer, ${twcSrf.Fields.POWER_NOTES} as power_notes,
                        ${twcSrf.Fields.SRF_SUBMITTED_BY} as submitted_by,
                        ${twcSrf.Fields.LICENSE_REQUESTED_BY} as lic_req_by, ${twcSrf.Fields.LICENCE_PACK_SIGNED_BY} as pack_signed_by,
                        ${twcSrf.Fields.LICENCE_PACK_REVIEWER} as pack_reviewer, ${twcSrf.Fields.TL_DRAWING_ASSIGNED_TO} as tl_drawing_by,
                        (select min(p.id) from customrecord_twc_prof p where p.custrecord_twc_prof_username = s.${twcSrf.Fields.LICENCE_PACK_EXECUTED_BY}) as pack_exec_by,
                        TO_CHAR(${twcSrf.Fields.SRF_REQUESTED_DATE}, 'YYYY-MM-DD') as requested_date,
                        TO_CHAR(${twcSrf.Fields.WORKS_PERMITTED_DATE}, 'YYYY-MM-DD') as permit_date
                from    ${twcSrf.Type} s
                where   s.id = ${parseInt(srfId) || 0}
            `);
            if (!srf) { throw new Error(`No SRF found for id: ${srfId}`); }
            srf.status = parseInt(srf.status);
            return srf;
        }

        function srfDates(srfId, fields) {
            if (fields.length == 0) { return {}; }
            return coreSql.first(`select ${fields.map(f => { return `TO_CHAR(${f}, 'YYYY-MM-DD') as ${f}`; }).join(', ')} from ${twcSrf.Type} where id = ${parseInt(srfId)}`) || {};
        }

        function loadReview(srfId, iteration) {
            return coreSql.first(`
                select  r.*, TO_CHAR(r.${twcSrfReview.Fields.SUBMISSION_DATE}, 'YYYY-MM-DD') as sub_date_ymd, TO_CHAR(r.${twcSrfReview.Fields.TL_REVIEW_COMPLETE}, 'YYYY-MM-DD') as tl_comp_ymd
                from    ${twcSrfReview.Type} r
                where   r.${twcSrfReview.Fields.SRF} = ${parseInt(srfId)}
                and     r.${twcSrfReview.Fields.REVIEW_ITERATION} = ${parseInt(iteration)}
                order by r.id desc
            `);
        }

        function existingWorkflow(srfId) {
            return coreSql.first(`select id from ${twcSrfWorkflow.Type} where ${twcSrfWorkflow.Fields.SRF} = ${parseInt(srfId) || 0}`)?.id || null;
        }

        function existingSds(srfId) {
            return coreSql.first(`select id from ${twcSds.Type} where ${twcSds.Fields.SRF} = ${parseInt(srfId) || 0} order by id`)?.id || null;
        }

        // @@NOTE: light check for the SRF page button (no stage / review queries)
        function canBuild(srfInfo) {
            if (!srfInfo?.id) { return false; }
            if (!isT(srfInfo[twcSrf.Fields.RADIX_MIGRATED])) { return false; }
            if (ALLOWED_STATUS.indexOf(parseInt(srfInfo[twcSrf.Fields.SRF_STATUS])) < 0) { return false; }
            return !existingWorkflow(srfInfo.id);
        }

        // ---------------------------------------------------------------------------------------------
        // plan: what the workflow of the SRF will look like (nothing is saved)
        // ---------------------------------------------------------------------------------------------
        function plan(srfId) {
            var srf = loadSrf(srfId);
            var warnings = [];
            if (!isT(srf.radix_migrated)) { throw new Error(`SRF ${srf.name} was not migrated from Radix`); }
            if (ALLOWED_STATUS.indexOf(srf.status) < 0) { throw new Error(`SRF ${srf.name}: status '${srf.status_name}' does not get a workflow`); }
            var wkfId = existingWorkflow(srf.id);
            if (wkfId) { return { srf: srf, exists: wkfId }; }

            var n = parseInt(srf.iterations) || 1;
            if (srf.status == S.Resubmitted && n < 2) {
                warnings.push(`status Re-Submitted with ${n} feedback loop iteration(s): treated as 2`);
                n = 2;
            }
            if (srf.status == S.Submitted && n > 1) {
                warnings.push(`status Submitted with ${n} feedback loop iterations: treated as 1`);
                n = 1;
            }

            var stages = loadStages();
            var sets = [{ key: 'base', stages: stages.base, iteration: n > 1 ? n - 1 : 1, previous: n > 1 }];
            if (n > 1) { sets.push({ key: 'loop', stages: stages.loop, iteration: n, previous: false }); }
            sets.forEach(set => {
                set.review = loadReview(srf.id, set.iteration);
                var needsReview = set.previous || [S.Submitted, S.Resubmitted].indexOf(srf.status) < 0;
                if (!set.review && needsReview) { warnings.push(`no SRF review for iteration ${set.iteration}: checks set as ${srf.status == S.UnderReview && !set.previous ? 'In Progress' : 'Not Required'}`); }
            });

            // @@NOTE: target rank on the main path for the current SRF status (inProgress = false: the target stage is left New, as initWorkFlow does on submit)
            var target = { rank: 1, inProgress: false };
            var dateFields = [];
            [].concat(stages.base, stages.loop).forEach(s => { srfDateFields(s.formJson).forEach(f => { if (dateFields.indexOf(f) < 0) { dateFields.push(f); } }); });
            var dates = srfDates(srf.id, dateFields);
            switch (srf.status) {
                case S.Submitted: target = { rank: 1, inProgress: false }; break;
                case S.UnderReview: target = { rank: 2, inProgress: true }; break;
                case S.FeedbackIssued: target = { rank: 3.5, inProgress: true }; break;
                case S.Resubmitted: target = { rank: 1, inProgress: true }; break;
                case S.SRFApproved: target = { rank: 4, inProgress: true }; break;
                case S.LicenceRequested: target = { rank: dates[twcSrf.Fields.LICENCE_PACK_PRODUCED] ? 6 : 5, inProgress: true }; break;
                case S.LicenceIssued: target = { rank: 7, inProgress: true }; break;
                case S.LicenceSigned: target = { rank: 8, inProgress: true }; break;
                case S.LicenceExecuted: target = { rank: 9, inProgress: true }; break;
            }

            // @@NOTE: the stage 'actual' date: the last SRF date its form writes (e.g. License Requested: approval date, licence requested)
            const srfActual = (stage) => {
                var fields = srfDateFields(stage.formJson);
                var value = null;
                fields.forEach(f => { if (dates[f]) { value = dates[f]; } });
                return value;
            };

            var items = [];
            sets.forEach(set => {
                var review = set.review;
                // @@NOTE: the stages of the set whose role is on the review loop are the 'previous iteration' ones when set.previous
                var checks = set.stages.filter(s => { return s.role == ROLE.CHECK; });
                var checkDone = (stage) => {
                    if (!review) { return false; }
                    if (stage.passf && isT(review[stage.passf])) { return true; }
                    return reviewTextFields(stage.formJson).some(f => { return str(review[f]) != ''; });
                };

                set.stages.forEach(stage => {
                    var role = stage.role;
                    var item = { stage: stage.id, stageName: stage.name, role: role.key, set: set.key, hidden: isT(stage.is_hidden), delta: parseInt(stage.delta_days) || 0, status: WS.NEW, actual: null, review: null, reviewPassed: null };
                    var previousLoopStage = set.previous && (isT(stage.is_loop) || role == ROLE.SUBMITTED || role == ROLE.INITIAL_REVIEW);

                    if (role == ROLE.CHECK) {
                        item.review = review ? review.id : null;
                        var done = checkDone(stage);
                        if (done) { item.reviewPassed = !!(stage.passf && isT(review[stage.passf])); }
                        if (previousLoopStage || target.rank > 2) {
                            item.status = done ? WS.COMPLETED : WS.NOT_REQUIRED;
                        } else if (target.rank == 2) {
                            item.status = done ? WS.COMPLETED : WS.IN_PROGRESS;
                        }
                        if (item.status == WS.COMPLETED) { item.actual = review?.tl_comp_ymd || review?.sub_date_ymd || null; }

                    } else if (role == ROLE.TL_DRAWING) {
                        // @@NOTE: parallel stage, opened by the Initial Review
                        if (target.rank >= 2 || n > 1) {
                            var drawing = dates[twcSrf.Fields.TL_DRAWING_UPLOADED];
                            item.status = drawing ? WS.COMPLETED : WS.IN_PROGRESS;
                            item.actual = drawing || null;
                        }

                    } else if (role == ROLE.FEEDBACK) {
                        if (previousLoopStage) {
                            item.status = WS.COMPLETED;
                        } else if (target.rank == 3.5) {
                            item.status = WS.IN_PROGRESS;
                        }
                        // @@NOTE: else New: branch not taken (Towercom Response picked License Requested), or not reached yet

                    } else if (role == ROLE.RESPONSE) {
                        item.review = review ? review.id : null;
                        if (previousLoopStage || target.rank > 3) {
                            item.status = WS.COMPLETED;
                            item.actual = review?.tl_comp_ymd || null;
                        } else if (target.rank == 2 && checks.length > 0 && checks.every(c => { return checkDone(c); })) {
                            item.status = WS.IN_PROGRESS;
                        }

                    } else if (previousLoopStage) {
                        item.status = WS.COMPLETED;

                    } else if (role.rank < target.rank) {
                        item.status = WS.COMPLETED;
                    } else if (role.rank == target.rank && target.inProgress) {
                        item.status = WS.IN_PROGRESS;
                    }

                    // @@NOTE: 'actual' of the completed stages (checks / response / TL drawing done above)
                    if (item.status == WS.COMPLETED && !item.actual) {
                        if (role == ROLE.SUBMITTED) {
                            item.actual = srf.requested_date || review?.sub_date_ymd || null;
                        } else if (role == ROLE.INITIAL_REVIEW || role == ROLE.RESUBMIT_REVIEW) {
                            item.actual = review?.sub_date_ymd || null;
                        } else if (role == ROLE.FEEDBACK) {
                            // @@NOTE: the feedback is closed by the re-submission (review of the next iteration)
                            item.actual = sets[1]?.review?.sub_date_ymd || null;
                        } else if (role == ROLE.COMPLETED) {
                            item.actual = srf.permit_date || null;
                        } else {
                            item.actual = srfActual(stage);
                        }
                    }
                    // @@NOTE: 'by' (workflow item profile) of the completed licence stages, copied from the SRF as the engine writes them
                    //         (acceptSrf: licence requested by, postSignature: pack signed by / pack executed by, an employee => its profile)
                    //         SDS Pack Produced and SDS Pack Reviewed: the licence pack reviewer, TL Drawing: the TL drawing assigned to
                    if (item.status == WS.COMPLETED) {
                        if (role == ROLE.TL_DRAWING) {
                            item.profile = srf.tl_drawing_by || null;
                        } else if (role == ROLE.LIC_REQUESTED) {
                            item.profile = srf.lic_req_by || null;
                        } else if (role == ROLE.PRODUCED || role == ROLE.REVIEWED) {
                            item.profile = srf.pack_reviewer || null;
                        } else if (role == ROLE.SIGNED) {
                            item.profile = srf.pack_signed_by || null;
                        } else if (role == ROLE.EXECUTED) {
                            item.profile = srf.pack_exec_by || null;
                        }
                    }
                    items.push(item);
                });
            });

            // @@NOTE: Licence Executed: as oTWC_srfWorkflowEngine.js isWorkFlowCompleted, the last stage (and the workflow) is completed when the works permitted date is set
            //         and it is the only open visible stage
            var wkfStatus = (srf.status == S.Submitted) ? WS.NEW : WS.IN_PROGRESS;
            var openVisible = () => { return items.filter(i => { return !i.hidden && i.status != WS.COMPLETED && i.status != WS.NOT_REQUIRED; }); };
            if (srf.status == S.LicenceExecuted) {
                var open = openVisible();
                if (open.length == 1 && open[0].role == ROLE.COMPLETED.key && srf.permit_date) {
                    open[0].status = WS.COMPLETED;
                    open[0].actual = srf.permit_date;
                    wkfStatus = WS.COMPLETED;
                } else if (open.length == 0) {
                    wkfStatus = WS.COMPLETED;
                }
            }

            // @@NOTE: planned dates of the open stages, as initWorkFlow: chained from today with the stage 'planned date delta' (hidden stages do not move the date)
            var planned = toYmd(new Date());
            items.forEach(i => {
                if (i.status == WS.COMPLETED || i.status == WS.NOT_REQUIRED || i.status == WS.CANCELLED) { return; }
                if (!i.hidden) { planned = addWorkingDays(planned, i.delta); }
                i.planned = planned;
            });

            // @@NOTE: the submitter is set on the first stage (initWorkFlow: the profile submitting)
            if (items.length > 0) { items[0].profile = srf.submitted_by || null; }

            var sds = null;
            if (SDS_STATUS.indexOf(srf.status) >= 0) {
                var sdsId = existingSds(srf.id);
                sds = sdsId ? { id: sdsId } : { create: true, status: srf.status == S.LicenceExecuted ? twcUtils.SdsStatus.Current : twcUtils.SdsStatus.Draft };
            }

            return { srf: srf, iteration: n, items: items, wkfStatus: wkfStatus, sds: sds, warnings: warnings, sets: sets.map(s => { return { key: s.key, iteration: s.iteration, review: s.review ? s.review.id : null }; }) };
        }

        function summary(p) {
            if (p.exists) { return `workflow ${p.exists} already exists`; }
            var count = {};
            p.items.forEach(i => { count[i.status] = (count[i.status] || 0) + 1; });
            var inProgress = p.items.filter(i => { return i.status == WS.IN_PROGRESS; }).map(i => { return `${i.stageName}${i.set == 'loop' ? ' (loop)' : ''}`; });
            var parts = [
                `status ${p.srf.status_name}, iteration ${p.iteration}`,
                `${p.items.length} stages: ${Object.keys(count).map(k => { return `${count[k]} ${WS_NAME[k] || k}`; }).join(', ')}`,
                `in progress: ${inProgress.length > 0 ? inProgress.join(', ') : 'none'}`,
                `workflow ${WS_NAME[p.wkfStatus]}`
            ];
            if (p.sds) { parts.push(p.sds.create ? `SDS to create (${p.sds.status == twcUtils.SdsStatus.Current ? 'Current' : 'Draft'}, no items)` : `SDS ${p.sds.id} exists`); }
            if (p.warnings.length > 0) { parts.push(`WARNING: ${p.warnings.join('; ')}`); }
            return parts.join(' | ');
        }

        // ---------------------------------------------------------------------------------------------
        // build: saves the planned workflow (+ SDS header)
        //        options.tag: run name (data migration) or 'SRF page', stored on the workflow notes / SDS import run (roll-back)
        //        governance: ~ 4 units per stage (20-25 stages) + queries + SDS
        // ---------------------------------------------------------------------------------------------
        function build(srfId, options) {
            options = options || {};
            var p = plan(srfId);
            if (p.exists) { throw new Error(`SRF ${p.srf.name} already has a workflow (${p.exists})`); }

            var wkf = twcSrfWorkflow.get();
            wkf.sRF = p.srf.id;
            wkf.name = `W${p.srf.name}`;
            wkf.status = p.wkfStatus;
            wkf.notes = `${NOTES_PREFIX}${options.tag || 'SRF page'}`;
            wkf.save();
            p.wkfId = wkf.id;

            var F = twcSrfWorkflowItem.Fields;
            p.items.forEach(i => {
                var item = twcSrfWorkflowItem.get();
                item.set(F.WORKFLOW, wkf.id);
                item.set(F.WORKFLOW_STAGE, i.stage);
                item.set(F.STATUS, i.status);
                if (i.planned) { item.set(F.PLANNED, twcUtils.fromJsToNs(i.planned)); }
                if (i.actual) { item.set(F.ACTUAL, twcUtils.fromJsToNs(i.actual)); }
                if (i.review) { item.set(F.REVIEW, i.review); }
                if (i.reviewPassed !== null) { item.set(F.REVIEW_PASSED, i.reviewPassed); }
                if (i.profile) { item.set(F.PROFILE, i.profile); }
                item.save();
                i.id = item.id;
            });

            if (p.sds?.create) { p.sds.id = createSds(p, options.tag); }
            return p;
        }

        // @@NOTE: SDS header as oTWC_sdsEngine.js getSds creates it, WITHOUT the SDS items (setSdsEquipments is not called)
        function createSds(p, tag) {
            var srf = p.srf;
            var review = p.sets[p.sets.length - 1].review ? twcSrfReview.get(p.sets[p.sets.length - 1].review) : null;
            var sds = twcSds.get();
            sds.name = twcUtils.getSdsName(srf.name);
            sds.sRF = srf.id;
            sds.site = srf.site;
            sds.customer = srf.customer;
            sds.status = twcUtils.SdsStatus.Draft;
            sds.powerSupplyComments = srf.power_notes;
            if (review) {
                sds.feeChargeBreakDown = review.feeChangeBreakdown;
                sds.feeReduction = review.feeReduction;
                sds.feeUplift = review.feeUplift;
                sds.newLicenseFee = review.newLicenceFee;
                sds.previousLicenseFee = parseFloat(review.newLicenceFee || 0) - parseFloat(review.feeUplift || 0) + parseFloat(review.feeReduction || 0);
                sds.additionalSRFConiditons = review.tLReviewComments;
            }
            sds.includeLicenseMap = recu.lookUp(twcCompany.Type, srf.customer, twcCompany.Fields.SDS_INCLUDE_LICENSE_MAP);
            sds.set(twcSds.Fields.RADIX_IMPORT_RUN, tag || 'SRF page');
            sds.save();
            // @@NOTE: licence executed: Current, the other current SDS of the same site / customer => Superseded
            if (p.sds.status == twcUtils.SdsStatus.Current) { twcSdsEngine.setAsCurrent({ id: srf.id }); }
            return sds.id;
        }

        return {
            NOTES_PREFIX: NOTES_PREFIX,
            ALLOWED_STATUS: ALLOWED_STATUS,
            canBuild: canBuild,
            plan: plan,
            summary: summary,
            build: build
        }
    });
