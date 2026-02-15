
import { createClient } from '@supabase/supabase-js';

// Hardcoded for debugging
const supabaseUrl = 'https://pgmmesqsxocsqwoobfkb.supabase.co';
const supabaseAnonKey = 'sb_publishable_EuHS-BT1Fc5nHbKu8S20kg_DK31m3HU';

const supabase = createClient(supabaseUrl, supabaseAnonKey);

async function inspectSchema() {
    console.log('Inspecting profiles table schema...');

    // 1. Try to fetch an existing profile to see columns
    const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .limit(1);

    if (error) {
        console.error('Error fetching profiles:', error);
        // If error is about missing column, it will show here
    } else if (data && data.length > 0) {
        console.log('Success! Found profile columns:', Object.keys(data[0]));
    } else {
        console.log('Profiles table is empty. Cannot inspect columns via SELECT *.');

        // 2. Try to insert a dummy record with just ID to see if it accepts it
        // If 'email' is required but missing from schema cache, this might throw a specific error
        console.log('Attempting minimal insert test...');
        const randomId = '00000000-0000-0000-0000-' + Math.floor(Math.random() * 1000000000000).toString().padStart(12, '0');

        const { error: insertError } = await supabase
            .from('profiles')
            .insert([{ id: randomId }])
            .select();

        if (insertError) {
            console.error('Insert failed:', insertError.message);
        } else {
            console.log('Insert success! (Cleaned up immediately)');
            await supabase.from('profiles').delete().eq('id', randomId);
        }
    }
}

inspectSchema();
