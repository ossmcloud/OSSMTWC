using System.Dynamic;
using System.Text.Json;
using ZstdSharp.Unsafe;


public class NSEngineCsv {
    //const string URL = "https://9061443-sb1.extforms.netsuite.com/app/site/hosting/scriptlet.nl?script=1597&deploy=1&compid=9061443_SB1&ns-at=AAEJ7tMQdQwtQsRFNIW8CUFQJmGAxNYtlxu70wSA0FxBrs7PYcY";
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


    // Profile certification files: CSV columns [0] id (Radix file id), [1] FILE TYPE (Climber / Rescue / RF / Rooftop Certification), [2] COMPANY (name),
    //   [3] RADIX profile_id, [4] RADIX Root, [5] RADIX path and filename (e.g. /public/uploads/profiles/3336/12444), [6] File Type (ext), [7] file name,
    //   [8] file description, [9] SUBMITTED (dd/MM/yyyy)
    // @@NOTE: the description can contain commas (quoted) so lines are split with SplitCsvLine
    // @@NOTE: files are imported as Approved, the latest file of each profile / cert (by SUBMITTED, then Radix file id) is also linked to the profile cert field
    //         (only if the file is on disk, the suitelet never overwrites a file already on the profile)
    public void UpdateProfileCertFiles(string csvFileName) {
        Console.WriteLine($"TRANSFER PROFILE CERTIFICATION FILE: {csvFileName}");

        // @@NOTE: FILE TYPE => [Radix file type id (RADIX_FILE_TYPES in oTWC_importRadixFile_sl.js), twcUtils.Certs[x].code]
        Dictionary<string, (string radixType, string certCode)> certTypes = new Dictionary<string, (string, string)> {
            { "Climber Certification", ("5", "climber") },
            { "Rescue Certification", ("6", "rescue") },
            { "RF Certification", ("7", "rf") },
            { "Rooftop Certification", ("8", "rooftop") },
        };

        string[] fileLines = System.IO.File.ReadAllLines(csvFileName);

        // @@NOTE: first pass: latest file (on disk) of each profile / cert => Radix file id
        Dictionary<string, (DateTime submitted, long fileId)> latest = new Dictionary<string, (DateTime, long)>();
        for (int lx = 1; lx < fileLines.Length; lx++) {
            if (string.IsNullOrWhiteSpace(fileLines[lx])) { continue; }
            string[] v = SplitCsvLine(fileLines[lx]);
            if (v.Length < 10 || !certTypes.ContainsKey(v[1].Trim())) { continue; }
            long fileId = 0;
            if (!long.TryParse(v[0].Trim(), out fileId)) { continue; }
            if (!File.Exists(ProfileCertFilePath(v[5]))) { continue; }
            DateTime submitted = DateTime.MinValue;
            DateTime.TryParseExact(v[9].Trim(), "dd/MM/yyyy", System.Globalization.CultureInfo.InvariantCulture, System.Globalization.DateTimeStyles.None, out submitted);

            string key = $"{v[3].Trim()}|{v[1].Trim()}";
            if (!latest.ContainsKey(key) || submitted > latest[key].submitted || (submitted == latest[key].submitted && fileId > latest[key].fileId)) {
                latest[key] = (submitted, fileId);
            }
        }

        // @@NOTE: second pass: upload
        for (int lx = 1; lx < fileLines.Length; lx++) {
            if (string.IsNullOrWhiteSpace(fileLines[lx])) { continue; }
            string filePath = string.Empty;
            try {
                string[] fileValues = SplitCsvLine(fileLines[lx]);
                if (fileValues.Length < 10) { throw new Exception($"Invalid line, expected 10 columns, found {fileValues.Length}"); }

                string radixFileId = fileValues[0].Trim();
                string fileTypeName = fileValues[1].Trim();
                string profileId = fileValues[3].Trim();
                string radixPath = fileValues[5].Trim();
                string fileName = fileValues[7].Trim();

                if (!certTypes.ContainsKey(fileTypeName)) { throw new Exception($"Unknown file type: {fileTypeName}"); }

                // /public/uploads/profiles/3336/12444 => C:\e_drive\.temp\twc-radix-data\profiles\3336\12444
                filePath = ProfileCertFilePath(radixPath);
                if (Path.GetFileName(filePath) != radixFileId) { throw new Exception($"Radix file id {radixFileId} does not match path {radixPath}"); }
                if (Path.GetFileName(Path.GetDirectoryName(filePath)) != profileId) { throw new Exception($"Radix profile id {profileId} does not match path {radixPath}"); }

                string key = $"{profileId}|{fileTypeName}";
                bool linkToProfile = latest.ContainsKey(key) && latest[key].fileId.ToString() == radixFileId;

                Console.Write($"Line: {lx}: {profileId} - {fileTypeName.PadRight(21)} - {(linkToProfile ? "LINK" : "    ")} - {filePath.PadRight(60)} ");
                (bool s, string r) = this.UploadFile(filePath, profileId, TWCRecordType.PROFILE, fileName, "", new Dictionary<string, string> {
                    { "fileType", certTypes[fileTypeName].radixType },
                    { "certCode", certTypes[fileTypeName].certCode },
                    { "linkToProfile", linkToProfile ? "T" : "F" },
                });
                LogFile.Log(Path.GetFileName(csvFileName), lx, filePath, r);

            } catch (System.Exception ex) {
                Console.WriteLine($"ERROR: {ex.Message}");
                LogFile.Log(Path.GetFileName(csvFileName), lx, filePath, $"ERROR: {ex.Message}");
            }
        }

        Console.WriteLine();
    }

    private static string ProfileCertFilePath(string radixPath) {
        return radixPath.Trim().Replace("/public/uploads", @"C:\e_drive\.temp\twc-radix-data").Replace('/', '\\');
    }

    // reads a CSV file as records: handles quoted values with commas, "" escaped quotes and line breaks (a record can span more lines)
    private static List<string[]> ReadCsvRecords(string csvFileName) {
        string text = System.IO.File.ReadAllText(csvFileName);
        List<string[]> records = new List<string[]>();
        List<string> values = new List<string>();
        System.Text.StringBuilder current = new System.Text.StringBuilder();
        bool inQuotes = false;
        for (int i = 0; i < text.Length; i++) {
            char c = text[i];
            if (inQuotes) {
                if (c == '"') {
                    if (i + 1 < text.Length && text[i + 1] == '"') { current.Append('"'); i++; } else { inQuotes = false; }
                } else {
                    current.Append(c);
                }
            } else if (c == '"') {
                inQuotes = true;
            } else if (c == ',') {
                values.Add(current.ToString());
                current.Clear();
            } else if (c == '\r' || c == '\n') {
                if (c == '\r' && i + 1 < text.Length && text[i + 1] == '\n') { i++; }
                values.Add(current.ToString());
                current.Clear();
                if (values.Count > 1 || values[0].Length > 0) { records.Add(values.ToArray()); }
                values.Clear();
            } else {
                current.Append(c);
            }
        }
        values.Add(current.ToString());
        if (values.Count > 1 || values[0].Length > 0) { records.Add(values.ToArray()); }
        return records;
    }

    // splits a CSV line, handles quoted values (with commas and "" escaped quotes)
    private static string[] SplitCsvLine(string line) {
        List<string> values = new List<string>();
        System.Text.StringBuilder current = new System.Text.StringBuilder();
        bool inQuotes = false;
        for (int i = 0; i < line.Length; i++) {
            char c = line[i];
            if (inQuotes) {
                if (c == '"') {
                    if (i + 1 < line.Length && line[i + 1] == '"') { current.Append('"'); i++; } else { inQuotes = false; }
                } else {
                    current.Append(c);
                }
            } else if (c == '"') {
                inQuotes = true;
            } else if (c == ',') {
                values.Add(current.ToString());
                current.Clear();
            } else {
                current.Append(c);
            }
        }
        values.Add(current.ToString());
        return values.ToArray();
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


    // Trouble Ticket files: CSV (Sample Trouble Ticket Data ..._REV2.csv) column [0] ID = Radix Trouble Ticket id (other columns ignored)
    // @@NOTE: header and descriptions contain quoted line breaks, so the file is read as CSV records (ReadCsvRecords), not lines: lx = record number
    // @@NOTE: the files are on disk in trouble_tickets\{ticket id}\{radix file id} (no extension): name / type / description come from RadixDB
    // @@NOTE: the same ticket id can be on more records, each ticket folder is processed once
    public void UpdateTroubleTicketFiles(string csvFileName) {
        Console.WriteLine($"TRANSFER TROUBLE TICKET FILE: {csvFileName}");

        HashSet<string> done = new HashSet<string>();
        List<string[]> records = ReadCsvRecords(csvFileName);
        for (int lx = 1; lx < records.Count; lx++) {
            string folderPath = string.Empty;
            try {
                string ticketId = records[lx][0].Trim();
                if (string.IsNullOrEmpty(ticketId)) { continue; }
                if (!long.TryParse(ticketId, out _)) { throw new Exception($"Invalid Radix trouble ticket id: {ticketId}"); }
                if (!done.Add(ticketId)) { continue; }

                folderPath = Path.Join(@"C:\e_drive\.temp\twc-radix-data\trouble_tickets", ticketId);
                string[] files = Directory.Exists(folderPath) ? Directory.GetFiles(folderPath) : new string[0];
                if (files.Length == 0) {
                    string skip = "SKIPPED: no folder / no files on disk";
                    Console.WriteLine($"Line: {lx}: {ticketId} - {folderPath.PadRight(70)} {skip}");
                    LogFile.Log(Path.GetFileName(csvFileName), lx, folderPath, skip);
                    continue;
                }

                Array.Sort(files, StringComparer.OrdinalIgnoreCase);
                foreach (string filePath in files) {
                    Console.Write($"Line: {lx}: {ticketId} - {filePath.PadRight(70)} ");
                    (bool s, string r) = this.UploadFile(filePath, ticketId, TWCRecordType.TROUBLE_TICKET, null);
                    LogFile.Log(Path.GetFileName(csvFileName), lx, filePath, r);
                }

            } catch (System.Exception ex) {
                Console.WriteLine($"ERROR: {ex.Message}");
                LogFile.Log(Path.GetFileName(csvFileName), lx, folderPath, $"ERROR: {ex.Message}");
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