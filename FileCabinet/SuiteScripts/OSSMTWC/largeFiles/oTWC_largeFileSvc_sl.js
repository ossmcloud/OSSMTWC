/**
 * @NApiVersion 2.1
 * @NScriptType Suitelet
 * @NModuleScope public
 */
// @@NOTE: large files suitelet (ported from OSSMOMT largeFiles/o_largeFileSvc_sl.js), see largeFiles/oTWC_largeFileSvc.js
//         GET  lfile=<chunk 0 id>[&inline=T]   page that loads the chunks, rebuilds the file in the browser and downloads it (inline: shows a PDF / image)
//                                              @@NOTE: the stored content is base64 (as uploaded), a suitelet can only write text so the file cannot be streamed as is (OMT did, for text files)
//         POST chunk=T  { fileId }              { content } of one chunk (base64 piece), used by the page above and by ui/views/oTWC_baseView.js (previewFile / downloadFile)
//         POST info=T   { fileId }              { info } large file info (chunk ids, name, type), null for a normal file
//         POST save=T   { name, content, folder, type, fileType, size }   largeFileSvc.save
//         POST load=T   { fileId }              largeFileSvc.load (whole content: small enough files only, the response size is limited)
//         errors are returned as { error }
define(['SuiteBundles/Bundle 548734/O/core.js', './oTWC_largeFileSvc.js'],
    function (core, largeFileSvc) {

        const onRequest = ({ request, response }) => {

            if (request.method === 'GET') {
                if (!request.parameters.lfile) { throw new Error('No large file id'); }

                var info = largeFileSvc.getLargeFileInfo(request.parameters.lfile);
                if (!info) { throw new Error('This is not a large file'); }

                response.setHeader({ name: 'Content-Type', value: 'text/html; charset=utf-8' });
                response.write({ output: getDownloadPage(info, request.parameters.inline == 'T') });

            } else {
                var resp = null;
                try {
                    var payload = request.body ? JSON.parse(request.body) : {};
                    if (request.parameters.chunk == 'T') {
                        resp = { content: largeFileSvc.loadChunk(payload.fileId) };

                    } else if (request.parameters.info == 'T') {
                        resp = { info: largeFileSvc.getLargeFileInfo(payload.fileId) };

                    } else if (request.parameters.save == 'T') {
                        resp = largeFileSvc.save(payload);

                    } else if (request.parameters.load == 'T') {
                        resp = largeFileSvc.load(payload);

                    } else {
                        throw new Error('invalid post parameters');
                    }
                } catch (error) {
                    core.logError('LARGE-FILE-SVC', error);
                    resp = { error: error.message || String(error) };
                }

                response.setHeader({ name: 'Content-Type', value: 'application/json; charset=utf-8' });
                response.write({ output: JSON.stringify(resp) });
            }

        };

        // @@NOTE: plain html + fetch (no framework): it is opened directly (e.g. from the native file list, oTWC_attach_twcfiles_ue.js)
        function getDownloadPage(info, inline) {
            var data = JSON.stringify({ name: info.name, type: info.type, fileType: info.fileType, chunks: info.chunks, inline: inline }).replace(/</g, '\\u003c');
            return `<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8" />
    <title>${String(info.name || 'file').replace(/[<>&"]/g, '')}</title>
    <style>
        html, body { margin: 0; height: 100%; font-family: Arial, Helvetica, sans-serif; font-size: 14px; }
        #lf-status { padding: 15px; }
        #lf-view { width: 100%; height: 100%; border: none; }
    </style>
</head>
<body>
    <div id="lf-status">Loading file, please wait...</div>
    <script>
        (async function () {
            var lf = ${data};
            var status = document.getElementById('lf-status');
            function mimeType() {
                if (lf.type) { return lf.type; }
                var ft = String(lf.fileType || '').toUpperCase();
                if (ft == 'PDF') { return 'application/pdf'; }
                if (ft.indexOf('IMAGE') > 0) { var t = ft.replace('IMAGE', '').toLowerCase(); return 'image/' + (t == 'jpg' ? 'jpeg' : t); }
                return 'application/octet-stream';
            }
            try {
                // same suitelet (script / deploy kept), chunk=T instead of lfile / inline
                var url = new URL(window.location.href);
                url.searchParams.delete('lfile');
                url.searchParams.delete('inline');
                url.searchParams.set('chunk', 'T');
                var content = '';
                for (var i = 0; i < lf.chunks.length; i++) {
                    status.innerText = 'Loading file, please wait... (' + (i + 1) + ' of ' + lf.chunks.length + ')';
                    var res = await fetch(url.toString(), { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ fileId: lf.chunks[i] }) });
                    var json = await res.json();
                    if (json.error) { throw new Error(json.error); }
                    content += json.content;
                }
                var bytes = atob(content);
                var buffer = new Uint8Array(bytes.length);
                for (var b = 0; b < bytes.length; b++) { buffer[b] = bytes.charCodeAt(b); }
                var type = mimeType();
                var blobUrl = URL.createObjectURL(new Blob([buffer], { type: type }));

                if (lf.inline && (type == 'application/pdf' || type.indexOf('image/') == 0)) {
                    status.style.display = 'none';
                    var view = document.createElement(type == 'application/pdf' ? 'iframe' : 'img');
                    view.id = 'lf-view';
                    if (type != 'application/pdf') { view.style.height = 'auto'; }
                    view.src = blobUrl;
                    document.body.appendChild(view);
                } else {
                    var link = document.createElement('a');
                    link.href = blobUrl;
                    link.download = lf.name || 'file';
                    link.innerText = lf.name || 'file';
                    status.innerText = 'Your download should start automatically, if it does not click here: ';
                    status.appendChild(link);
                    link.click();
                }
            } catch (error) {
                status.style.color = 'red';
                status.innerText = 'The file could not be loaded: ' + (error.message || error);
            }
        })();
    </script>
</body>
</html>`;
        }

        return { onRequest };

    });
