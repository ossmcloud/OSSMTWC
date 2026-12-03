/**
 * @NApiVersion 2.1
 * @NModuleScope public
 */
define(['N/file', 'N/search', 'N/record', 'N/https', 'SuiteBundles/Bundle 548734/O/core.js', 'SuiteBundles/Bundle 548734/O/core.sql.js', 'SuiteBundles/Bundle 548734/O/core.base64.js', '../largeFiles/oTWC_largeFileSvc.js'],
    function (file, search, record, https, core, coreSql, base64, largeFileSvc) {

        function readFile(fileId) {
            try {
                var url = core.url.script('ossm_nslink_micorsvc_sl', { action: 'FILE_READ', file: fileId })
                var response = https.get({ url: url });
                if (response.code != 200) { throw new Error(response.body); }
                response = response.body;
                var dirt = response.indexOf('<!--');
                if (dirt > 0) { response = response.substring(0, dirt); }
                response = JSON.parse(response);
                if (response.status != 200) { throw new Error(response.message); }
                return response.content;
            } catch (error) {
                return file.load(fileId).getContents();
                //throw new Error(`could not retrieve file content [${fileId}]: ${error.message}`);
            }
        }

        function writeFile(fileInfo) {
            // @@NOTE: N/file refuses files over 10MB: bigger content is saved in chunks (largeFiles/oTWC_largeFileSvc.js), fileId = chunk 0
            //         previewed / downloaded through oTWC_microSvc_sl.js view-file (ui/views/oTWC_baseView.js: previewFile / downloadFile)
            if (largeFileSvc.isLargeFile(fileInfo.content)) {
                var largeFile = largeFileSvc.save({ name: fileInfo.name, content: fileInfo.content, folder: fileInfo.folder, type: fileInfo.type, fileType: fileInfo.fileType, size: fileInfo.size });
                return { fileId: largeFile.fileId };
            }

            try {
                var url = core.url.script('ossm_nslink_micorsvc_sl', { action: 'FILE_WRITE' })
                var response = https.post({ url: url, body: JSON.stringify(fileInfo) });
                if (response.code != 200) { throw new Error(response.body); }
                response = JSON.parse(response.body);
                if (response.status != 200) { throw new Error(response.message); }
                return response.content;

            } catch (error) {
                // NOTE: we cannot read file contents from client script which kis extremely annoying for debug
                //       in addition we cannot use the suitelet from the server side (probably should use a RESTLet but WTF)
                //       anyway, this is a dirty but very effective and quick solution 
                //       we read/write via suitelet, if we get this error is because we are running on server so we use the N/file API

                if (error.message != 'The URL must be a fully qualified HTTPS URL.') { throw error; }

                //if (isNaN(parseInt(fileInfo.folder))) { fileInfo.folder = src.getSSFolder(fileInfo.folder); }
                var myFile = file.create({
                    name: fileInfo.name,
                    fileType: fileInfo.fileType || file.Type.PLAINTEXT,
                    contents: fileInfo.content,
                    encoding: file.Encoding.UTF8,
                    folder: fileInfo.folder,
                    isOnline: fileInfo.isOnline == 'T'
                });
                return { fileId: myFile.save() };
            }
        }

        function getFileType(mimeType) {
            if (!mimeType) { return 'PLAINTEXT'; }
            // @@TODO: not all MIME types are supported here, add as required
            if (mimeType == 'application/pdf') {
                return 'PDF';
            } else if (mimeType.indexOf('docx') > 0) {
                return 'WORD';
            } else if (mimeType.indexOf('xls') > 0) {
                return 'EXCEL';
            } else if (mimeType.indexOf('zip') > 0) {
                return 'ZIP';
            } else if (mimeType == 'text/csv') {
                return 'CSV';
            } else if (mimeType.indexOf('image') == 0) {
                var imgType = mimeType.replace('image/', '').toUpperCase();
                if (imgType == 'JPEG') { imgType = 'JPG'; }
                return imgType + 'IMAGE';
            } else {
                return 'PLAINTEXT'
            }
        }

        function getFileTypeFromExt(fileName) {
            var ext = fileName.substring(fileName.lastIndexOf('.') + 1)?.toLowerCase();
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
                return 'PLAINTEXT'
            }

        }

        function createFolderIfNotExist(folderPath, parentId) {
            try {
                var folderArray = folderPath.split('/');
                var firstFolder = folderArray[0];
                var nextFolders = folderArray.slice(1);
                var filters = [];

                filters.push({ name: 'name', operator: 'is', values: [firstFolder] });
                if (parentId) {
                    filters.push({ name: 'parent', operator: 'anyof', values: [parentId] });
                } else {
                    filters.push({ name: 'istoplevel', operator: 'is', values: true });
                }

                var folderSearch = search.create({
                    type: search.Type.FOLDER,
                    filters: filters
                });

                var folderId = null;
                folderSearch.run().each(function (result) {
                    folderId = result.id;
                    return false;
                });

                if (!folderId) {
                    var folderRecord = record.create({ type: record.Type.FOLDER });
                    folderRecord.setValue({ fieldId: 'name', value: firstFolder });
                    if (parentId) {
                        folderRecord.setValue({ fieldId: 'parent', value: parentId });
                    }
                    folderId = folderRecord.save();
                }

                if (!nextFolders || nextFolders.length == 0) return folderId;

                return createFolderIfNotExist(nextFolders.join('/'), folderId);
            } catch (error) {
                if (error.message.indexOf('A folder with the same name already exists') >= 0) {
                    return createFolderIfNotExist(folderPath, parentId);
                }
                throw error;
            }

        }


        return {
            getFileType: getFileType,
            getFileTypeFromExt: getFileTypeFromExt,
            readFile: readFile,
            writeFile: writeFile,
            createFolderIfNotExist: createFolderIfNotExist
        }
    });
