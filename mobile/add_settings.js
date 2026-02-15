
const { createClient } = require('@supabase/supabase-js');

// Config from src/lib/supabase.js
const supabaseUrl = 'https://pgmmesqsxocsqwoobfkb.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBnbW1lc3FzeG9jc3F3b29iZmtiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjQxNjI5ODMsImV4cCI6MjA3OTczODk4M30.EHQvgEtsyTeiw2FA0kK-w1w0xBJFfrvr730Eldp_dU4';

const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function insertSetting() {
    console.log("Adding 'mobile_app_version' to system_settings...");

    const defaultValue = {
        "ios_version": "1.1.0",
        "ios_min_version": "1.0.0",
        "android_version": "1.1.0",
        "android_min_version": "1.0.0",
        "download_url": "https://edumatrix-app.com"
    };

    const { data, error } = await supabase
        .from('system_settings')
        .insert([
            { key: 'mobile_app_version', value: defaultValue }
        ])
        .select();

    if (error) {
        console.error("Error inserting setting:", error.message);
        return;
    }

    console.log("✅ Setting ADDED successfully!");
    console.log(data);
}

insertSetting();
