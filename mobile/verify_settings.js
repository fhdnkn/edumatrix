
const { createClient } = require('@supabase/supabase-js');

// Config from src/lib/supabase.js
const supabaseUrl = 'https://pgmmesqsxocsqwoobfkb.supabase.co';
const supabaseAnonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBnbW1lc3FzeG9jc3F3b29iZmtiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjQxNjI5ODMsImV4cCI6MjA3OTczODk4M30.EHQvgEtsyTeiw2FA0kK-w1w0xBJFfrvr730Eldp_dU4';

const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function checkSetting() {
    console.log("Checking for 'mobile_app_version' in system_settings...");

    const { data, error } = await supabase
        .from('system_settings')
        .select('*')
        .eq('key', 'mobile_app_version') // Fix: query logic
        .maybeSingle();

    if (error) {
        console.error("Error fetching data:", error.message);
        return;
    }

    if (data) {
        console.log("✅ Setting FOUND:");
        console.log(JSON.stringify(data.value, null, 2));
    } else {
        console.log("❌ Setting NOT FOUND.");
    }
}

checkSetting();
