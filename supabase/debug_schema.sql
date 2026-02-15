-- List all tables in the current database
SELECT 
    table_schema, 
    table_name 
FROM 
    information_schema.tables 
WHERE 
    table_type = 'BASE TABLE' 
    AND table_schema NOT IN ('information_schema', 'pg_catalog');
