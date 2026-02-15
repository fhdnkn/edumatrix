const { createClient } = require('@supabase/supabase-js');
const fs = require('fs');
const path = require('path');

// Manually parse .env
const envPath = path.resolve(__dirname, '.env');
let env = {};
if (fs.existsSync(envPath)) {
    const content = fs.readFileSync(envPath, 'utf8');
    content.split('\n').forEach(line => {
        const match = line.match(/^([^=]+)=(.*)$/);
        if (match) {
            const key = match[1].trim();
            const value = match[2].trim().replace(/^["']|["']$/g, ''); // Remove quotes
            env[key] = value;
        }
    });
}

const supabaseUrl = 'https://pgmmesqsxocsqwoobfkb.supabase.co';
const supabaseKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBnbW1lc3FzeG9jc3F3b29iZmtiIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjQxNjI5ODMsImV4cCI6MjA3OTczODk4M30.EHQvgEtsyTeiw2FA0kK-w1w0xBJFfrvr730Eldp_dU4';

if (!supabaseUrl || !supabaseKey) {
    console.error('Missing Supabase credentials');
    process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

async function debugStudents() {
    console.log('Fetching specific course...');
    const { data: course, error: courseError } = await supabase
        .from('courses')
        .select('*')
        .eq('id', '71e21307-d155-4bbd-8e26-8750d95a2081')
        .single();

    if (courseError) {
        console.error('Error fetching course:', courseError);
    } else {
        console.log('Course found:', course);
    }
}

debugStudents();
