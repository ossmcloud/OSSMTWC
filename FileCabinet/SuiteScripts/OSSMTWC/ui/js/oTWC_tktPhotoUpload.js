/**
 * @NApiVersion 2.1
 * @NModuleScope public
 */
define(['SuiteBundles/Bundle 548734/O/core.js', 'SuiteBundles/Bundle 548734/O/core.https.j.js', '../../O/oTWC_dialogEx.js', '../../O/controls/oTWC_ui_ctrl.js', '../../data/oTWC_icons.js'],
    (core, https, dialog, twcUI, twcIcons) => {

        // @@NOTE: trouble ticket photos upload dialog (client side), shared by:
        //              the portal ticket page (ui/js/oTWC_troubleTicket.js: uploadPhotos): ticket files and 'Upload Resolution Photos'
        //              the NetSuite support case form (oTWC_attach_twcfiles_cs.js: uploadTktResolutionPhotos, Issue 209): resolution photos of the linked ticket
        //              or, when the case has no ticket, of the case itself
        //          each photo is posted to the ticket suitelet (oTWC_troubleTicket_sl.js: 'upload-tkt-photo' => ui/modules/oTWC_troubleTicketUtils.js: saveTktImage)
        //          options: { tktId, caseId (support case, used when there is no tktId), isRes (resolution photos), onDone () => {} (all uploaded with no error) }
        //          on error the errors are shown and the page is reloaded (the photos uploaded are saved)
        function open(options) {
            var html = jQuery(`
                <div>
                    ${twcUI.render({ type: twcUI.CTRL_TYPE.BUTTON, id: 'upload-photo-button', value: 'Upload Photo' })}
                    ${twcUI.render({ type: twcUI.CTRL_TYPE.FILE, id: 'upload-photo', accept: '.jpg, .jpeg, .png', hide: true })}
                    <div id="upload-photo-list" class="twc-div-table-r">
                    </div>
                </div>
            `)

            var photos = [];
            var photoList = html.find('#upload-photo-list');

            var form = twcUI.init({}, html);
            form.getControl('upload-photo-button').on('click', e => {
                form.getControl('upload-photo').input.click()
            })

            form.getControl('upload-photo').on('change', e => {
                e.target.readFile(file => {
                    photos.push(file);

                    var photoListItem = jQuery(`
                        <div>
                            <div class="photo-upload-status" style="width: 35px;"></div>
                            <div style="width: 250px; white-space: nowrap;">${file.name}</div>
                            <div>
                                ${twcUI.render({ type: twcUI.CTRL_TYPE.TEXT, id: 'upload-photo-' + photos.length, width: '100%', hint: 'enter some notes if required' })}
                            </div>
                            <div class="twc-clickable" style="width: 35px; text-align: center;">${twcIcons.get('trash', 20, 'red')}</div>
                        </div>
                    `);
                    // @@NOTE: the status icon element is kept on the photo: a removed photo removes its list item, so the list position would not match the photo index
                    Object.defineProperty(file, 'statusEl', { value: photoListItem.find('.photo-upload-status'), enumerable: false });
                    photoListItem.find('.twc-clickable').click(e => {
                        photoListItem.remove();
                        file.deleted = true;
                    })
                    photoListItem.find('input').change(e => {
                        file.notes = jQuery(e.currentTarget).val().trim();
                    })

                    photoList.append(photoListItem);
                })
            })

            dialog.open({
                title: options.isRes ? 'Upload Resolution Photos' : 'Upload Ticket Files',
                content: form.ui,
                size: { width: '1000px', height: '500px' },
                ok: (dlg) => {
                    uploadPhoto(options, photoList, photos, 0, () => {
                        var errors = photos.filter(p => { return p.error !== undefined; })
                        if (errors.length > 0) {
                            var errorHtml = '';
                            core.array.each(errors, e => { errorHtml += `<b>${e.name}</b>: ${e.error?.error || e.error?.message || e.error}<hr />`; });
                            dialog.error(errorHtml, () => { location.reload(); });
                            return;
                        }
                        dlg.close();
                        if (options.onDone) { options.onDone(); }
                    });
                    return false;
                }
            });
        }

        // @@NOTE: one photo at a time (each post carries the whole file), the status icon of the photo is updated as it goes
        //         deleted photos (trash icon) are skipped
        function uploadPhoto(options, photoList, photos, idx, callback) {
            if (photos[idx] === undefined) {
                callback();
                return;
            }

            if (photos[idx].deleted) {
                uploadPhoto(options, photoList, photos, idx + 1, callback);
                return;
            }

            var photoListItem = photos[idx].statusEl;
            photoListItem.html(`<span class="twc-wait-cursor">${twcIcons.get('waitWheel', 16)}</span>`);

            var url = core.url.script('otwc_troubleticket_sl', { action: 'upload-tkt-photo' });
            https.promise.post({ url: url, body: { tkt: options.tktId, case: options.caseId, _isRes: options.isRes ? 'T' : '', photo: photos[idx] } }).then(resp => {
                if (resp.error) {
                    photoListItem.html(twcIcons.get('exclamation', 16, 'red'));
                    photos[idx].error = resp;
                } else {
                    photoListItem.html(twcIcons.get('shieldCheck', 16, 'lime'));
                }
                uploadPhoto(options, photoList, photos, idx + 1, callback);

            }).catch(err => {
                photoListItem.html(twcIcons.get('exclamation', 16, 'red'));
                photos[idx].error = err;
                uploadPhoto(options, photoList, photos, idx + 1, callback);
            });
        }

        return {
            open: open
        }
    });
