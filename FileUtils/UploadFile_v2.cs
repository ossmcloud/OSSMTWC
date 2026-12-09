using System.Dynamic;
using System.Text.Json;
using ZstdSharp.Unsafe;


public class NSEngineCsv {
    // const string URL = "https://9061443-sb1.extforms.netsuite.com/app/site/hosting/scriptlet.nl?script=1597&deploy=1&compid=9061443_SB1&ns-at=AAEJ7tMQdQwtQsRFNIW8CUFQJmGAxNYtlxu70wSA0FxBrs7PYcY";
    const string URL = "https://9061443.extforms.netsuite.com/app/site/hosting/scriptlet.nl?script=2120&deploy=1&compid=9061443&ns-at=AAEJ7tMQ4c50iHTxXTylX72Bu270Rx_t304a-tx5gFnevuep2bk";



    private RadixDB _radix = new RadixDB();
    private HttpClient _nsClient;

    public NSEngineCsv() {
        _nsClient = new HttpClient();
    }


    public void UpdateSiteFiles(string csvFileName, string targetFolder) {
        Console.WriteLine($"TRANSFER SITE FILE: {targetFolder}: {csvFileName}");

        string[] fileLines = System.IO.File.ReadAllLines(csvFileName);
        for (int lx = 1; lx < fileLines.Length; lx++) {
            try {
                string[] fileValues = fileLines[lx].Split(',');
                string filePath = fileValues[2].Trim().Replace("/var/www/html/public/uploads", @"C:\e_drive\.temp\twc-radix-data");
                string siteId = fileValues[0].Trim();

                filePath = Path.Join(filePath, fileValues[3]);

                Console.Write($"Line: {lx}: {siteId} - {filePath.PadRight(100)} ");
                (bool s, string r) = this.UploadFile(filePath, siteId, TWCRecordType.SITE, fileValues[5], targetFolder);
                LogFile.Log(Path.GetFileName(csvFileName), lx, filePath, r);

            } catch (System.Exception ex) {
                Console.Write($"ERROR: {ex.Message}");
            }
        }

        Console.WriteLine();
    }


    public void UpdateEntityFiles(string csvFileName, string recordType) {
        Console.WriteLine($"TRANSFER ENTITY FILE: {recordType}: {csvFileName}");

        string[] fileLines = System.IO.File.ReadAllLines(csvFileName);

        for (int lx = 1; lx < fileLines.Length; lx++) {
            try {
                string[] fileValues = fileLines[lx].Split(',');
                if (fileValues[5] != "TRANSFER") { continue; }

                string filePath = fileValues[2].Trim().Replace("/var/www/html/public/uploads", @"C:\e_drive\.temp\twc-radix-data");
                string profileId = fileValues[0].Trim();

                filePath = Path.Join(filePath, fileValues[3]);

                Console.Write($"Line: {lx}: {profileId} - {filePath.PadRight(100)} ");
                (bool s, string r) = this.UploadFile(filePath, profileId, recordType, fileValues[7].Trim());
                LogFile.Log(Path.GetFileName(csvFileName), lx, filePath, r);

            } catch (System.Exception ex) {
                Console.Write($"ERROR: {ex.Message}");
            } finally {
                // Console.WriteLine();
            }
        }
    }


    // Company H&S Plan / Method Statement files: CSV columns [0] id (Radix file id), [1] FILE TYPE (H&S Plan / Method Statement), [2] COMPANY (name),
    //   [3] RADIX Root, [4] RADIX path and filename (e.g. /public/uploads/companies/4/27), [5] File Type (ext), [6] file name, [7] file description, [8] SUBMITTED
    // @@NOTE: the company Radix id is the parent folder of the file in [4] (the COMPANY column is the name only)
    // @@NOTE: the twc file type comes from the FILE TYPE column (mapped to the Radix file type id), not from the Radix DB
    public void UpdateCompanyHsMsFiles(string csvFileName) {
        Console.WriteLine($"TRANSFER COMPANY H&S / METHOD STATEMENT FILE: {csvFileName}");

        // @@NOTE: same ids as RADIX_FILE_TYPES in oTWC_importRadixFile_sl.js
        Dictionary<string, string> radixFileTypes = new Dictionary<string, string> {
            { "H&S Plan", "1" },
            { "Method Statement", "2" },
        };

        string[] fileLines = System.IO.File.ReadAllLines(csvFileName);
        for (int lx = 1; lx < fileLines.Length; lx++) {
            if (string.IsNullOrWhiteSpace(fileLines[lx])) { continue; }
            string filePath = string.Empty;
            try {
                string[] fileValues = fileLines[lx].Split(',');
                if (fileValues.Length < 7) { throw new Exception($"Invalid line, expected 9 columns, found {fileValues.Length}"); }

                string radixFileId = fileValues[0].Trim();
                string fileTypeName = fileValues[1].Trim();
                string radixPath = fileValues[4].Trim();
                string fileName = fileValues[6].Trim();

                if (!radixFileTypes.ContainsKey(fileTypeName)) { throw new Exception($"Unknown file type: {fileTypeName}"); }

                // /public/uploads/companies/4/27 => C:\e_drive\.temp\twc-radix-data\companies\4\27
                filePath = radixPath.Replace("/public/uploads", @"C:\e_drive\.temp\twc-radix-data").Replace('/', '\\');
                string companyId = Path.GetFileName(Path.GetDirectoryName(filePath));
                if (Path.GetFileName(filePath) != radixFileId) { throw new Exception($"Radix file id {radixFileId} does not match path {radixPath}"); }

                Console.Write($"Line: {lx}: {companyId} - {fileTypeName.PadRight(16)} - {filePath.PadRight(70)} ");
                (bool s, string r) = this.UploadFile(filePath, companyId, TWCRecordType.COMPANY, fileName, "", new Dictionary<string, string> { { "fileType", radixFileTypes[fileTypeName] } });
                LogFile.Log(Path.GetFileName(csvFileName), lx, filePath, r);

            } catch (System.Exception ex) {
                Console.WriteLine($"ERROR: {ex.Message}");
                LogFile.Log(Path.GetFileName(csvFileName), lx, filePath, $"ERROR: {ex.Message}");
            }
        }

        Console.WriteLine();
    }



    // SDS files: CSV columns [0] RADIX SDS ID, [1] SRF (RADIX SRF ID), [5] Radix Location
    // the pdf path is built from the SRF id (Radix Location / File Name columns are not reliable): srf\{srfId}\sds\full_sds_{srfId}.pdf
    // the suitelet finds the SDS via the SRF radix id and uses the SDS radix id as a cross-check
    public void UpdateSdsFiles(string csvFileName) {
        Console.WriteLine($"TRANSFER SDS FILE: {csvFileName}");

        string[] fileLines = System.IO.File.ReadAllLines(csvFileName);
        for (int lx = 1; lx < fileLines.Length; lx++) {
            try {
                if (string.IsNullOrWhiteSpace(fileLines[lx])) { continue; }

                string[] fileValues = fileLines[lx].Split(',');
                string sdsId = fileValues[0].Trim();
                string srfId = fileValues[1].Trim();
                string filePath = Path.Join(@"C:\e_drive\.temp\twc-radix-data\srf", srfId, "sds", $"full_sds_{srfId}.pdf");

                Console.Write($"Line: {lx}: {srfId} - {filePath.PadRight(100)} ");
                if (!File.Exists(filePath)) {
                    string skip = $"SKIPPED: no SDS file on disk ({(fileValues.Length > 5 ? fileValues[5].Trim() : "")})";
                    Console.WriteLine(skip);
                    LogFile.Log(Path.GetFileName(csvFileName), lx, filePath, skip);
                    continue;
                }

                (bool s, string r) = this.UploadFile(filePath, srfId, TWCRecordType.SDS, null, "", new Dictionary<string, string> { { "radixSdsId", sdsId } });
                LogFile.Log(Path.GetFileName(csvFileName), lx, filePath, r);

            } catch (System.Exception ex) {
                Console.Write($"ERROR: {ex.Message}");
            }
        }

        Console.WriteLine();
    }


    // SRF files: CSV columns [0] SRF ID (Radix SRF id), [1] id (Radix file id), ..., [last] path (e.g. /public/uploads/srf/6853/23269 or /public/uploads/towercom_response/23306)
    // @@NOTE: the name column can contain commas (quoted), so the path is read from the LAST column; name / type / description come from RadixDB (file has no extension)
    public void UpdateSrfFiles(string csvFileName) {
        Console.WriteLine($"TRANSFER SRF FILE: {csvFileName}");

        string[] fileLines = System.IO.File.ReadAllLines(csvFileName);
        for (int lx = 1; lx < fileLines.Length; lx++) {
            try {
                if (string.IsNullOrWhiteSpace(fileLines[lx])) { continue; }

                string[] fileValues = fileLines[lx].Split(',');
                string srfId = fileValues[0].Trim();
                string filePath = fileValues[fileValues.Length - 1].Trim().Replace("/public/uploads", @"C:\e_drive\.temp\twc-radix-data");

                Console.Write($"Line: {lx}: {srfId} - {filePath.PadRight(100)} ");
                (bool s, string r) = this.UploadFile(filePath, srfId, TWCRecordType.SRF, null);
                LogFile.Log(Path.GetFileName(csvFileName), lx, filePath, r);

            } catch (System.Exception ex) {
                Console.Write($"ERROR: {ex.Message}");
            }
        }

        Console.WriteLine();
    }


    // SAF files: CSV columns [0] SAF ID (Radix SAF id), [1] file_id (Radix file id), [2] File Type (H&S Plan / Method Statement), [3] Company RADIX ID
    // @@NOTE: these are the contractor company H&S / Method Statement files, already imported on the company (Company_files.csv)
    //         nothing is uploaded: the suitelet links the existing company file to the SAF
    public void LinkSafFiles(string csvFileName) {
        Console.WriteLine($"LINK SAF FILE: {csvFileName}");

        string[] fileLines = System.IO.File.ReadAllLines(csvFileName);
        for (int lx = 1; lx < fileLines.Length; lx++) {
            if (string.IsNullOrWhiteSpace(fileLines[lx])) { continue; }
            string resp = string.Empty;
            string label = string.Empty;
            try {
                string[] fileValues = fileLines[lx].Split(',');
                string safId = fileValues[0].Trim();
                string fileId = fileValues[1].Trim();
                label = $"SAF {safId} - Radix file {fileId}";

                Console.Write($"Line: {lx}: SAF {safId} - file {fileId} ");
                resp = PostToNs("link-saf-file", new Dictionary<string, string> {
                    { "recordType", TWCRecordType.SAF },
                    { "radixId", safId },
                    { "radixFileId", fileId },
                    { "fileType", fileValues[2].Trim() },
                    { "radixCompanyId", fileValues[3].Trim() },
                });

            } catch (System.Exception ex) {
                Console.Write($"ERROR: {ex.Message}");
                resp = $"ERROR: {ex.Message}";

            } finally {
                Console.WriteLine();
            }
            LogFile.Log(Path.GetFileName(csvFileName), lx, label, resp);
        }

        Console.WriteLine();
    }


    // posts the payload to the import suitelet, throws if the suitelet returns an error, returns the response message
    private string PostToNs(string action, Dictionary<string, string> payload) {
        HttpRequestMessage request = new HttpRequestMessage(HttpMethod.Post, $"{URL}&action={action}");
        request.Content = new StringContent(System.Text.Json.JsonSerializer.Serialize(payload));

        JObject jResponse = null;
        HttpResponseMessage response = _nsClient.Send(request);
        using (StreamReader reader = new StreamReader(response.Content.ReadAsStream())) { jResponse = new JObject(reader.ReadToEnd()); }

        if (jResponse.HasProperty("error")) { throw new Exception(jResponse.GetString("error")); }
        Console.Write(jResponse.GetString("message"));

        return jResponse.GetString("message");
    }


    public (bool, string) UploadFile(string filePath, string radixId, string recordType, string targetFileName, string targetFolder = "", Dictionary<string, string>? extra = null) {
        bool success = false;
        string resp = string.Empty;
        try {
            string fileType = string.Empty;
            string fileName = Path.GetFileNameWithoutExtension(filePath);
            string ext = Path.GetExtension(filePath);
            string submitted = string.Empty;
            string descr = string.Empty;
            string radixFileId = string.Empty;


            RadixFileInfo fileInfo = null;
            if (string.IsNullOrEmpty(ext)) {
                fileInfo = _radix.GetFileInfo(fileName);
                //if (fileInfo.Deleted) { throw new Exception("File is flagged as deleted in Radix"); }
                fileName = fileInfo.Name;
                fileType = fileInfo.Type.ToString();
                submitted = fileInfo.Submitted.ToString("yyyy-MM-dd HH:mm:ss");
                descr = fileInfo.Description;
                radixFileId = fileInfo.ID.ToString();
            } else {
                fileName = Path.GetFileName(filePath);
            }


            byte[] fileBytes = File.ReadAllBytes(filePath);
            string base64String = Convert.ToBase64String(fileBytes);

            Dictionary<string, string> payload = new Dictionary<string, string> {
                { "recordType", recordType },
                { "radixId", radixId },
                { "fileType", fileType },
                { "fileName", string.IsNullOrEmpty(targetFileName) ? fileName : targetFileName },
                { "folder", targetFolder },
                { "submitted", submitted },
                { "description", descr },
                { "radixFileId", radixFileId },
            };
            if (extra != null) {
                foreach (var kv in extra) { payload[kv.Key] = kv.Value; }
            }
            payload["content"] = base64String;

            resp = PostToNs("upload-file", payload);
            if (fileInfo != null && fileInfo.Deleted) { resp += " WARN: File is flagged as deleted in Radix"; }

            success = true;
        } catch (System.Exception ex) {
            Console.Write($"ERROR: {ex.Message}");
            resp = $"ERROR: {ex.Message}";

        } finally {
            Console.WriteLine();
        }

        return (success, resp);
    }




}