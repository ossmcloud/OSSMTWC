Console.WriteLine("RADIX to Nexus file utility - v0.0 (2026-09-10)");
Console.WriteLine("-----------------------------------------------");

try {

    LogFile.InitLog();

    NSEngineCsv ns = new NSEngineCsv();

    // @@GONE LIVE - START
    // ns.UpdateSiteFiles(@"C:\e_drive\OSSM Developments\OSSMTWC\.docs\fileTransfer\live\Site_access_docs.csv", "Access");
    // ns.UpdateSiteFiles(@"C:\e_drive\OSSM Developments\OSSMTWC\.docs\fileTransfer\live\Site_license_map.csv", "Licence Maps");
    // ns.UpdateEntityFiles(@"C:\e_drive\OSSM Developments\OSSMTWC\.docs\fileTransfer\Company_files.csv", TWCRecordType.COMPANY);
    // ns.UpdateCompanyHsMsFiles(@"C:\e_drive\OSSM Developments\OSSMTWC\.docs\fileTransfer\live\CompanyFiles_HS_Method.csv");
    // ns.UpdateProfileCertFiles(@"C:\e_drive\OSSM Developments\OSSMTWC\.docs\fileTransfer\live\Profile_files_v2.csv");
    // ns.UpdateEntityFiles(@"C:\e_drive\OSSM Developments\OSSMTWC\.docs\fileTransfer\Profile_files.csv", TWCRecordType.PROFILE);
    //
    // ns.UpdateSdsFiles(@"C:\e_drive\OSSM Developments\OSSMTWC\.docs\fileTransfer\live\SDS_docs.csv");
    // ns.UpdateSrfFiles(@"C:\e_drive\OSSM Developments\OSSMTWC\.docs\fileTransfer\live\SRF_Files.csv");
    // ns.LinkSafFiles(@"C:\e_drive\OSSM Developments\OSSMTWC\.docs\fileTransfer\live\SAF_Files.csv");
    //
    // ns.UpdateSiteFiles(@"C:\e_drive\OSSM Developments\OSSMTWC\.docs\fileTransfer\live\Site_access_docs_v2.csv", "Access");
    // ns.UpdateSiteFiles(@"C:\e_drive\OSSM Developments\OSSMTWC\.docs\fileTransfer\live\Site_license_map_v2.csv", "Licence Maps");
    //
    // ns.UpdateProfileCertFiles(@"C:\e_drive\OSSM Developments\OSSMTWC\.docs\fileTransfer\live\Profile_files_v2.1.csv");
    //
    // @@GONE LIVE - END

     ns.UpdateTroubleTicketFiles(@"C:\e_drive\OSSM Developments\OSSMTWC\.docs\dataMigration\.docs\sample_files\csv\Sample Trouble Ticket Data 2026-11-11_REV2.csv");












    // NSEngine ns = new NSEngine();
    // ns.UploadFolder(@"C:\e_drive\.temp\twc-radix-data\profiles\3", TWCRecordType.PROFILE);
    // return;

    // ns.UploadCompanyFiles();
    // ns.UploadProfileFiles();
    // ns.UploadSiteFiles("Bralee - TSO1007");



} catch (System.Exception ex) {
    Console.WriteLine(ex.Message);

} finally {
    Console.WriteLine("-----------------------------------------------");
    Console.WriteLine("Press enter to exit");
    Console.ReadLine();
}


