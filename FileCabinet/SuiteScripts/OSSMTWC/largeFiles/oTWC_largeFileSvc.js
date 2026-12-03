/**
 * @NApiVersion 2.1
 * @NModuleScope public
 */
// @@NOTE: large files (ported from OSSMOMT largeFiles/o_largeFileSvc.js)
//         N/file refuses a file bigger than 10MB, so a large file is saved as a list of JSON 'chunk' files (<name>_chunk_<n>.json, FILE_CHUNK_SIZE base64 characters each)
//              chunk 0: { name, type, fileType, content, files: [ids of chunks 1..n] }   <= this is the file id stored on the records (e.g. OSSMTWC file record)
//              chunk n: { name, type, fileType, content }
//         the content is the base64 string as uploaded from the browser, load() puts it back together
//         saving: O/oTWC_nsFileUtils.js: writeFile (content > LARGE_FILE_THRESHOLD), viewing / downloading: oTWC_microSvc_sl.js view-file + largeFiles/oTWC_largeFileSvc_sl.js
// @@IMPORTANT: the chunk format must stay compatible with the files already saved (chunk 0 'files' list, chunk names)
define(['N/file', 'SuiteBundles/Bundle 548734/O/core.js'],
    function (file, core) {

        // @@NOTE: 250MB is the max size we allow
        const FILE_MAX_SIZE = 262144000;
        // @@NOTE: however, we may not get the file size when saving the content, in which case we measure the length of the base64 string
        //         base64 increases the size by an average of 33%
        const FILE_MAX_SIZE_B64 = 420000000;
        const FILE_CHUNK_SIZE = 6000000;
        // @@NOTE: content (base64) longer than this is saved as a large file (N/file limit is 10MB)
        const LARGE_FILE_THRESHOLD = 9000000;
        // @@HARDCODED @@GO-LIVE :: large file suitelet script id (Objects/customscript_otwc_largefilesvc_sl.xml)
        const LARGE_FILE_SCRIPT_ID = 'otwc_largefilesvc_sl';


        function getFileType(mimeType) {
            if (!mimeType) { return null; }
            // @@TODO: not all MIME types are supported here, add as required
            if (mimeType == 'application/pdf') {
                return 'PDF';
            } else if (mimeType.indexOf('docx') > 0) {
                return 'WORD';
            } else if (mimeType.indexOf('xls') > 0) {
                return 'EXCEL';
            } else if (mimeType.indexOf('presentation') > 0) {
                return 'POWERPOINT';
            } else if (mimeType.indexOf('zip') > 0) {
                return 'ZIP';
            } else if (mimeType == 'text/csv') {
                return 'CSV';
            } else if (mimeType.indexOf('image') == 0) {
                var imgFormat = mimeType.replace('image/', '').toUpperCase();
                if (imgFormat == 'JPEG') { imgFormat = 'JPG'; }
                return imgFormat + 'IMAGE';
            } else {
                return null;
            }
        }
        function getFileTypeFromExt(fileName) {
            var ext = String(fileName || '').substring(String(fileName || '').lastIndexOf('.') + 1)?.toLowerCase();
            if (ext == 'pdf') {
                return 'PDF';
            } else if (ext == 'doc' || ext == 'docx') {
                return 'WORD';
            } else if (ext == 'xls' || ext == 'xlsx' || ext == 'xlsm') {
                return 'EXCEL';
            } else if (ext == 'ppt' || ext == 'pptx') {
                return 'POWERPOINT';
            } else if (ext == 'zip') {
                return 'ZIP';
            } else if (ext == 'gzip') {
                return 'GZIP';
            } else if (ext == 'csv') {
                return 'CSV';
            } else if (ext == 'xml') {
                return 'XMLDOC';
            } else if (ext == 'html') {
                return 'HTMLDOC';
            } else if (ext == 'css') {
                return 'STYLESHEET';
            } else if (ext == 'svg') {
                return 'SVG';
            } else if (ext == 'js') {
                return 'JAVASCRIPT';
            } else if (ext == 'json') {
                return 'JSON';
            } else if (ext == 'dwg') {
                return 'AUTOCAD';
            } else if (ext == 'ico') {
                return 'ICON';
            } else if (ext == 'png' || ext == 'jpeg' || ext == 'jpg' || ext == 'bmp' || ext == 'gif') {
                var imgFormat = ext.toUpperCase();
                if (imgFormat == 'JPEG') { imgFormat = 'JPG'; }
                return imgFormat + 'IMAGE';
            } else {
                return 'MISCBINARY'
            }
        }

        function isLargeFile(content) {
            return String(content || '').length > LARGE_FILE_THRESHOLD;
        }

        function splitLargeFile(options) {
            var chunkSize = FILE_CHUNK_SIZE;

            const length = options.content.length;
            const count = Math.ceil(length / chunkSize);
            const fileChunks = new Array(count);

            for (let i = 0, o = 0; i < count; i++, o += chunkSize) {
                fileChunks[i] = {
                    name: options.name,
                    type: options.type || '',
                    fileType: options.fileType || getFileType(options.type) || getFileTypeFromExt(options.name),
                    content: options.content.slice(o, o + chunkSize)
                };
            }
            return fileChunks;
        }

        // @@NOTE: options: { name, content (base64), folder, type (mime type, optional), fileType (N/file type, optional), size (bytes, optional) }
        //         returns { fileId (chunk 0 = the id to store), files (all chunk ids) }
        function saveLargeFile(options) {

            if (!options) { throw new Error('no parameter'); }
            if (!options.name || !options.content || !options.folder) { throw new Error('invalid file parameter'); }

            if ((options.size && options.size > FILE_MAX_SIZE) || options.content.length > FILE_MAX_SIZE_B64) {
                throw new Error(`The file you are trying to save is too big, a maximum of 250MB is allowed`);
            }

            var fileChunks = splitLargeFile(options);
            var files = [];
            // @@NOTE: saved last to first: chunk 0 gets the ids of chunks 1..n (serialised before its own id is added to the list)
            for (var fcx = (fileChunks.length - 1); fcx >= 0; fcx--) {
                if (fcx == 0) { fileChunks[fcx].files = files; }
                var nsFileChunkId = file.create({
                    name: `${options.name}_chunk_${fcx}.json`,
                    fileType: file.Type.JSON,
                    contents: JSON.stringify(fileChunks[fcx]),
                    encoding: file.Encoding.UTF8,
                    folder: options.folder
                }).save();
                files.unshift(nsFileChunkId);
            }
            return { fileId: files[0], files: files }
        }

        // @@NOTE: returns the N/file object for a normal file, for a large file an object with the whole content (name, type, fileType, content, files, getContents())
        //         the whole content of a large file can be too big for a suitelet response, to send it to the browser use getLargeFileInfo + chunks (oTWC_largeFileSvc_sl.js)
        function loadLargeFile(options) {

            if (!options) { throw new Error('no parameter'); }
            if (options.constructor.name == 'Number' || options.constructor.name == 'String') { options = { fileId: options }; }
            if (!options.fileId) { throw new Error('no file id provided'); }

            var firstFile = file.load(options.fileId);

            if (firstFile.fileType != 'JSON') { return firstFile; }

            var temp = JSON.parse(firstFile.getContents());
            if (temp.files === undefined) { return firstFile; }
            firstFile = temp;

            // @@NOTE: 'files' lists chunks 1..n (chunk 0 content is already in firstFile.content)
            for (var fx = 0; fx < firstFile.files.length; fx++) {
                var nextFile = loadFileContent(firstFile.files[fx], true);
                firstFile.content += nextFile.content;
            }

            if (!firstFile.fileType && firstFile.type) {
                firstFile.fileType = getFileType(firstFile.type);
            }
            if (!firstFile.fileType) {
                firstFile.fileType = getFileTypeFromExt(firstFile.name);
            }

            firstFile.getContents = function () { return this.content; }

            return firstFile;
        }
        function loadFileContent(fileId, parse) {
            var content = file.load(fileId).getContents();
            if (parse) { return JSON.parse(content); }
            return content;
        }

        // @@NOTE: null for a normal file, for a large file (chunk 0 id): { fileId, name, type, fileType, chunks: [ids of all chunks, in order] } (no content)
        //         nsFile: the N/file object of fileId if already loaded (saves a load)
        function getLargeFileInfo(fileId, nsFile) {
            var firstFile = nsFile || file.load(fileId);
            if (firstFile.fileType != 'JSON') { return null; }
            var temp = null;
            try { temp = JSON.parse(firstFile.getContents()); } catch (e) { return null; }
            if (!temp || !Array.isArray(temp.files) || temp.content === undefined) { return null; }
            return {
                fileId: firstFile.id,
                name: temp.name,
                type: temp.type || '',
                fileType: temp.fileType || getFileType(temp.type) || getFileTypeFromExt(temp.name),
                chunks: [firstFile.id].concat(temp.files)
            }
        }

        // @@NOTE: the content of one chunk, only for large file chunk files (JSON with name + content), anything else throws
        function loadChunk(fileId) {
            var f = file.load(fileId);
            if (f.fileType != 'JSON') { throw new Error('Not a large file chunk'); }
            var chunk = JSON.parse(f.getContents());
            if (!chunk || chunk.name === undefined || typeof chunk.content != 'string') { throw new Error('Not a large file chunk'); }
            return chunk.content;
        }

        // @@NOTE: page that rebuilds the file in the browser and downloads it (or shows it, inline = true), used where a link to the file is needed
        function getDownloadUrl(fileId, inline) {
            var params = { lfile: fileId };
            if (inline) { params.inline = 'T'; }
            return core.url.script(LARGE_FILE_SCRIPT_ID, params);
        }

        function saveAsync(file) {
            return new Promise(function (resolve, reject) {
                try {
                    resolve(saveLargeFile(file));
                } catch (error) {
                    reject(error);
                }
            })
        }
        function loadAsync(options) {
            return new Promise(function (resolve, reject) {
                try {
                    resolve(loadLargeFile(options));
                } catch (error) {
                    reject(error);
                }
            })
        }


        return {
            FILE_MAX_SIZE: FILE_MAX_SIZE,
            FILE_CHUNK_SIZE: FILE_CHUNK_SIZE,
            LARGE_FILE_THRESHOLD: LARGE_FILE_THRESHOLD,
            LARGE_FILE_SCRIPT_ID: LARGE_FILE_SCRIPT_ID,

            save: saveLargeFile,
            load: loadLargeFile,
            isLargeFile: isLargeFile,
            getLargeFileInfo: getLargeFileInfo,
            loadChunk: loadChunk,
            getDownloadUrl: getDownloadUrl,

            getFileType: getFileType,
            getFileTypeFromExt: getFileTypeFromExt,

            saveAsync: saveAsync,
            loadAsync: loadAsync,
        }

    });
