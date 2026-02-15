export const appConfig = {
    university: {
        nameEn: "Egyptian Russian University",
        nameAr: "الجامعة المصرية الروسية",
        facultyEn: "Faculty of Management, Economics and Business Technology",
        facultyAr: "كلية الإدارة والاقتصاد وتكنولوجيا الأعمال",
        logo: "/ERU_Logo_Final.png"
    },
    google: {
        clientId: "429751904718-nbo4rochniep3q6h15lmc78dik2651pr.apps.googleusercontent.com",
        apiKey: "", // Optional: Add API key if needed for public sheets
        scopes: [
            "https://www.googleapis.com/auth/spreadsheets.readonly",
            "https://www.googleapis.com/auth/drive.readonly"
        ]
    },
    landingPageType: 'product', // Options: 'product' (Main SaaS Page) | 'college' (Specific College Page)
    // Add other configurable items here as needed
};
