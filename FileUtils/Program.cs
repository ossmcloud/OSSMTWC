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
    // @@GONE LIVE - END


    // ns.UpdateEntityFiles(@"C:\e_drive\OSSM Developments\OSSMTWC\.docs\fileTransfer\Profile_files.csv", TWCRecordType.PROFILE);
    // 
    // ns.UpdateSdsFiles(@"C:\e_drive\OSSM Developments\OSSMTWC\.docs\fileTransfer\SDS_docs.csv");
    // ns.UpdateSrfFiles(@"C:\e_drive\OSSM Developments\OSSMTWC\.docs\fileTransfer\SRF_Files.csv");
    // ns.LinkSafFiles(@"C:\e_drive\OSSM Developments\OSSMTWC\.docs\fileTransfer\SAF_Files.csv");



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


