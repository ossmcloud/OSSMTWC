/**
 * @NApiVersion 2.1
 * @NModuleScope public
 */
define(['SuiteBundles/Bundle 548734/O/core.j.js', 'SuiteBundles/Bundle 548734/O/core.base64.js', '../../data/oTWC_icons.js', './oTWC_ui_ctrlBase.js'],
    (core, b64, icons, ctrlBase) => {

        // @@NOTE: values written into html attributes / textarea content must be escaped, otherwise a value like 19" Rack is cut at the quote (value="19" Rack")
        //         and saved truncated when the form is submitted. The browser decodes the entities so the control value is unchanged
        const escHtml = (v) => {
            if (v === null || v === undefined) { return ''; }
            return v.toString().replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
        }


        // @@NOTE: max size (bytes) of a file picked on a file control (readFile), null = no limit
        //         set by the page for non TL users (ui/views/oTWC_baseView.js: TWCPageBase constructor, twcConfig.MAX_UPLOAD_SIZE_MB_NON_TL), also checked on the server (O/oTWC_nsFileUtils.js: checkUploadSize)
        //         _onFileTooBig(message) shows the error (the page dialog), alert if not set
        var _maxFileSize = null;
        var _onFileTooBig = null;

        class InputControl {
            #options = null;
            #ui = null;
            #input = null;
            #events = {};
            #inputDelayHandle = null;
            constructor(options) {
                if (options.jquery) {
                    this.#ui = options;

                    var id = this.#ui.data('id');
                    var optionsJson = this.#ui.find(`#${id}_options`).html();
                    if (optionsJson) { optionsJson = b64.decode(optionsJson); }
                    this.#options = JSON.parse(optionsJson || '{}');
                    if (!this.#options.id) { this.#options.id = id; }
                    if (!this.#options.type) { this.#options.id = this.#ui.data('type'); }


                    this.initEvents();

                } else {
                    this.#options = options || {};
                }

                if (this.#options.type == ctrlBase.CTRL_TYPE.DATE) {
                    if (this.#options.value) {
                        if (this.#options.value.constructor.name == 'Date') {
                            this.#options.value = this.#options.value.format();
                        } else if (this.#options.value.constructor.name == 'String') {
                            this.#options.value = this.#options.value.split('T')[0];
                        }
                    }
                }

            }

            get id() { return this.#options.id; }
            get ui() { return this.#ui; }
            get type() { return this.#options?.type; }
            get label() {
                return this.#options?.label;
            } set label(val) {
                this.#options.label = val;
                this.#ui.find('label').html(`${this.#options.label}${this.mandatory ? ' *' : ''}`);
            }
            get input() { return this.#input; }
            get inputDelay() { return this.#options.inputDelay; }
            get mandatory() {
                return this.#options.mandatory;
            } set mandatory(val) {
                this.#options.mandatory = val;
                this.#ui.find('label').html(`${this.#options.label}${val ? ' *' : ''}`);
            }


            get hide() {
                return this.#ui.closest('ossm').css('display') == 'none';
            } set hide(val) {
                this.#ui.closest('ossm').css('display', val ? 'none' : 'inline');
            }
            get visible() {
                return !this.hide;
            } set visible(val) {
                this.hide = !val;
            }

            get disabled() {
                return this.#input.attr("disabled") !== undefined;
            } set disabled(val) {
                if (val) {
                    this.#input.attr('disabled', 'disabled');
                } else {
                    this.#input.removeAttr('disabled');
                }
            }

            get readOnly() {
                return this.#input.attr("readonly") !== undefined;
            } set readOnly(val) {
                if (val) {
                    this.#input.attr('readonly', 'readonly');
                } else {
                    this.#input.removeAttr('readonly');
                }
            }


            get value() {
                if (this.#options.type == ctrlBase.CTRL_TYPE.CHECKBOX) {
                    return this.#input.is(':checked');
                }
                return this.#input.val();
            } set value(v) {
                this.setValue(v);
                this.on('change');
            }

            setValue(v) {
                if (this.disabled) { return; }
                if (this.#options.type == ctrlBase.CTRL_TYPE.CHECKBOX) {
                    this.#input.prop('checked', v ? 'checked' : '');
                } else {
                    this.#input.val(v);
                }
                this.#ui.attr('data-value', v);
            }

            get valueObj() {
                var val = this.#input.val();
                return core.array.find(this.#options.dataSource, 'value', val);
            }

            setDataSource(dataSource) {
                if (this.#options.type != ctrlBase.CTRL_TYPE.SELECT) { return; }
                this.#options.dataSource = dataSource;

                this.#ui.find('data').html(JSON.stringify(this.#options));

                var htmlInput = '';
                if (!this.#options.noEmpty) {
                    htmlInput += `<option value="">${this.#options.hint || ''}</option>`;
                }
                core.array.each(this.#options.dataSource || [], item => {
                    htmlInput += `<option value="${item.value}" ${this.value == item.value ? 'selected' : ''}>${item.text}</value>`;
                })
                this.#input.html(htmlInput);

            }

            render(container) {
                var disabled = this.#options.disabled ? 'disabled' : '';
                var readOnly = this.#options.readOnly ? 'readonly' : '';

                if (this.#options.type == ctrlBase.CTRL_TYPE.SELECT && readOnly) {
                    disabled = 'disabled';
                }

                var label = '';
                if (this.#options.label) {
                    var mandatory = (this.#options.mandatory) ? ' *' : '';
                    label = `<label class="inline">${this.#options.label}${mandatory}</label>`;
                }

                var arrowDown = ''; var defaultWidth = '150px'; var inputWidth = '100%';
                if (this.#options.type == ctrlBase.CTRL_TYPE.DATETIME) {
                    defaultWidth = (disabled || readOnly) ? '160px' : '185px';
                }
                //var inputWidth = parseInt((this.#options.style?.width || defaultWidth).replace('px', '')) - 2;

                if (this.#options.style?.width || this.#options.width) {
                    defaultWidth = this.#options.style?.width || this.#options.width;
                }

                if (this.#options.type == ctrlBase.CTRL_TYPE.DATE || this.#options.type == ctrlBase.CTRL_TYPE.DATETIME) {
                    if (disabled || readOnly) {
                        inputWidth = defaultWidth;
                    } else {
                        inputWidth = this.#options.style?.width || defaultWidth;
                        if (inputWidth.indexOf('%') < 0) { inputWidth = (parseInt(inputWidth.replace('px', '')) - 32) + 'px'; }
                        arrowDown = `
                            <div style="vertical-align: bottom; width: 28px; min-width: 28px">
                                <span id="${this.#options.id}_arrow" style="cursor: pointer; display: inline-block; padding-left: 2px; margin-right: -4px;">${icons.ICONS.arrowDown}</span>
                            </div>
                        `;
                    }
                }



                var accept = this.#options.accept ? ` accept="${this.#options.accept}"` : '';
                var checked = ''; var min = ''; var max = ''; var rows = '';
                if (this.#options.type == ctrlBase.CTRL_TYPE.CHECKBOX) {
                    checked = this.#options.value ? 'checked' : '';
                } else if (this.#options.type == ctrlBase.CTRL_TYPE.NUMERIC) {
                    min = this.#options.min ? ` min="${this.#options.min}` : '';
                    max = this.#options.min ? ` min="${this.#options.max}` : '';
                } else if (this.#options.type == ctrlBase.CTRL_TYPE.TEXTAREA) {
                    rows = this.#options.rows ? ` rows="${this.#options.rows}"` : '';
                }

                var htmlInput = '';
                if (this.#options.type == ctrlBase.CTRL_TYPE.TEXTAREA) {
                    htmlInput = `<textarea id="${this.#options.id}" type="${this.#options.type}" class="twc" style="width: ${inputWidth}; margin-bottom: -5px;" autocomplete="off" placeholder="${this.#options.hint || ''}" ${accept} ${disabled} ${readOnly} ${checked} ${rows}>${escHtml(this.#options.value || '')}</textarea>`;
                } else if (this.#options.type == ctrlBase.CTRL_TYPE.SELECT) {
                    htmlInput = `<select id="${this.#options.id}" class="twc" style="width: ${inputWidth}" autocomplete="off" placeholder="${this.#options.hint || ''}" value="${this.#options.value || ''}" ${accept} ${disabled} ${readOnly} ${checked}/>`;
                    if (!this.#options.noEmpty) {
                        htmlInput += `<option value="">${this.#options.hint || ''}</option>`;
                    }
                    core.array.each(this.#options.dataSource || [], item => {
                        htmlInput += `<option value="${item.value}" ${this.#options.value == item.value ? 'selected' : ''}>${item.text}</value>`;
                    })
                    htmlInput += '</select>';
                } else {
                    var v = (this.#options.value == undefined || this.#options.value == null) ? '' : this.#options.value;
                    var minMax = '';
                    if (this.#options.min !== undefined) { minMax = ` min="${this.#options.min}"`; }
                    if (this.#options.max !== undefined) { minMax = ` max="${this.#options.max}"`; }
                    htmlInput = `<input id="${this.#options.id}" type="${this.#options.type}" class="twc" style="width: ${inputWidth}" autocomplete="off" placeholder="${this.#options.hint || ''}" value="${escHtml(v)}" ${accept} ${minMax} ${disabled} ${readOnly} ${checked}/>`;
                }


                var html = `
                    <div class="twc_ctrl" data-id="${this.#options.id}" data-type="${this.#options.type}" data-type="${this.#options.type}" data-value="${escHtml(this.#options.value?.value || this.#options.value || '')}" style="width: ${defaultWidth};">
                        ${label}
                        <div class="twc_ctrl_table" style="border: 1px solid var(--grid-color); border-radius: 7px;">
                            <div>
                                ${htmlInput}
                            </div>
                            ${arrowDown}
                        </div>
                        <data id="${this.#options.id}_options">
                            ${b64.encode(JSON.stringify(this.#options))}
                        </data>   
                    </div>
                `;

                html = ctrlBase.render(html, {
                    client: this.ui != null,
                    type: this.#options.type,
                    hide: this.#options.hide,
                    styles: this.#options.styles
                });

                if (container) {
                    html = jQuery(html);
                    this.#ui = html;
                    this.initEvents();

                }

                return html;
            }

            initEvents() {
                this.#input = this.#ui.find(`#${this.#options.id}`);

                this.#ui.find(`#${this.#options.id}_arrow`).click(e => {
                    if (this.#options.type == ctrlBase.CTRL_TYPE.DATE || this.#options.type == ctrlBase.CTRL_TYPE.DATETIME) {
                        if (this.disabled || this.readOnly) { return; }
                        this.#input[0].showPicker();
                    }
                });

                this.#input.on('input', e => {
                    if (this.inputDelay) {
                        window.clearTimeout(this.#inputDelayHandle);
                        this.#inputDelayHandle = window.setTimeout(() => {
                            this.on('input', e);
                        }, this.inputDelay);
                    } else {
                        this.on('input', e);
                    }
                })
                this.#input.on('change', e => {
                    this.on('change', e);
                })

            }

            on(eventName, callBack) {
                if (callBack && callBack.constructor.name == 'Function') {
                    // we are registering event 
                    if (!this.#events[eventName]) { this.#events[eventName] = []; }
                    this.#events[eventName].push(callBack);
                } else {
                    if (this.#events[eventName]) {
                        core.array.each(this.#events[eventName], cb => {
                            try {
                                cb({
                                    target: this,
                                    id: this.#options.id,
                                    value: this.#ui.data('value') || this.#input.val(),
                                    evt: callBack,
                                })
                            } catch (error) {
                                console.log(error);
                            }
                        })
                    }
                }
            }

            async readFileAsync() {
                return new Promise(function (resolve, reject) {
                    this.readFile(resolve);
                })
            }

            // @@NOTE: options.noSizeLimit skips the upload size limit (setMaxFileSize), e.g.: SAF completion photos are resized in the browser to fit (ui/js/oTWC_siteAccess.js: fitPhotoSize)
            readFile(callBack, options) {
                var pickedFile = this.#input[0].files[0];
                if (!pickedFile) { return; }
                if (_maxFileSize && !options?.noSizeLimit && pickedFile.size > _maxFileSize) {
                    this.#input.val('');
                    var msg = `The file "${pickedFile.name}" is too big (${(pickedFile.size / 1024 / 1024).toFixed(1)}MB), the maximum upload size is ${(_maxFileSize / 1024 / 1024).toFixed(0)}MB`;
                    if (_onFileTooBig) { _onFileTooBig(msg); } else { alert(msg); }
                    return;
                }
                var reader = new FileReader();
                reader.onload = (e) => {
                    var fileInfo = reader.result.split(',');
                    callBack({ name: this.#input[0].files[0].name, size: this.#input[0].files[0].size, type: fileInfo[0].split(/[\:;]+/)[1], content: fileInfo[1] });
                }
                reader.readAsDataURL(this.#input[0].files[0]);
            }


        }

        return {
            InputControl: InputControl,
            render: (options) => {
                var ctrl = new InputControl(options);
                return ctrl.render();
            },
            ui: (element) => {
                return new InputControl(element);
            },
            setMaxFileSize: (bytes, onFileTooBig) => {
                _maxFileSize = bytes || null;
                _onFileTooBig = onFileTooBig || null;
            },

        }

    });

