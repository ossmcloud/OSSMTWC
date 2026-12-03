/**
 * @NApiVersion 2.1
 * @NModuleScope public
 */
// @@NOTE: large files, browser side (ported from OSSMOMT largeFiles/o_largeFileUI.js), see largeFiles/oTWC_largeFileSvc.js
//         loadContent: rebuilds the base64 content of a large file from its chunks (one request per chunk, a whole large file is too big for one response)
define(['SuiteBundles/Bundle 548734/O/core.js', 'SuiteBundles/Bundle 548734/O/core.https.j.js'],
    function (core, https) {

        // @@HARDCODED @@GO-LIVE :: large file suitelet script id (Objects/customscript_otwc_largefilesvc_sl.xml), same as largeFiles/oTWC_largeFileSvc.js
        const LARGE_FILE_SCRIPT_ID = 'otwc_largefilesvc_sl';

        function parseResponse(resp) {
            if (typeof resp == 'string') { resp = JSON.parse(resp); }
            if (resp?.error) { throw new Error(resp.error.message || resp.error); }
            return resp;
        }

        function saveLargeFile(file, resolve, reject) {
            //
            if (!file) { throw new Error('no parameter'); }
            if (!file.name || !file.content) { throw new Error('Invalid file object'); }
            if (!file.folder) { throw new Error('No Folder specified'); }

            https.promise.post({
                url: core.url.script(LARGE_FILE_SCRIPT_ID, { save: 'T' }),
                body: file
            }).then(resp => {
                try {
                    resp = parseResponse(resp);
                } catch (error) {
                    if (reject) { reject(error); } else { alert(error.message); }
                    return;
                }
                if (resolve) { resolve(resp); } else { console.log(resp); }
            }).catch(err => {
                console.log(err);
                if (reject) { reject(err); }
            });
        }

        // @@NOTE: whole file in one response: small enough files only, use loadContent for large files
        function loadLargeFile(options, resolve, reject) {
            //
            if (!options) { throw new Error('no parameter'); }
            if (options.constructor.name == 'Number' || options.constructor.name == 'String') { options = { fileId: options }; }
            if (!options.fileId) { throw new Error('no file id provided'); }

            https.promise.post({
                url: core.url.script(LARGE_FILE_SCRIPT_ID, { load: 'T' }),
                body: options
            }).then(resp => {
                try {
                    resp = parseResponse(resp);
                } catch (error) {
                    if (reject) { reject(error); } else { alert(error.message); }
                    return;
                }
                if (resolve) { resolve(resp); } else { downloadFile(resp); }
            }).catch(err => {
                console.log(err);
                if (reject) { reject(err); }
            });
        }

        // @@NOTE: chunks: the chunk ids in order (largeFileSvc.getLargeFileInfo: chunks), onProgress(loaded, total) optional
        //         resolves the whole base64 content
        async function loadContent(chunks, onProgress) {
            var content = '';
            for (var cx = 0; cx < chunks.length; cx++) {
                if (onProgress) { onProgress(cx, chunks.length); }
                var resp = parseResponse(await https.promise.post({
                    url: core.url.script(LARGE_FILE_SCRIPT_ID, { chunk: 'T' }),
                    body: { fileId: chunks[cx] }
                }));
                content += resp.content;
            }
            if (onProgress) { onProgress(chunks.length, chunks.length); }
            return content;
        }

        function getDownloadUrl(fileId, inline) {
            var params = { lfile: fileId };
            if (inline) { params.inline = 'T'; }
            return core.url.script(LARGE_FILE_SCRIPT_ID, params);
        }

        function downloadFile(options) {
            var element = document.createElement('a');
            element.setAttribute('href', `data:${options.type};base64,` + encodeURIComponent(options.content));
            element.setAttribute('download', options.name);
            element.style.display = 'none';
            document.body.appendChild(element);
            element.click();
            document.body.removeChild(element);
        }

        function saveAsync(file) {
            return new Promise(function (resolve, reject) {
                saveLargeFile(file, resolve, reject);
            })
        }
        function loadAsync(options) {
            return new Promise(function (resolve, reject) {
                loadLargeFile(options, resolve, reject);
            })
        }


        return {
            save: saveLargeFile,
            load: loadLargeFile,
            loadContent: loadContent,
            getDownloadUrl: getDownloadUrl,

            saveAsync: saveAsync,
            loadAsync: loadAsync,

            downloadFile: downloadFile,
        }

    });
