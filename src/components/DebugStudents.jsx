import React, { useEffect, useState } from 'react';
import { fetchStudents } from '../lib/api/students';

const DebugStudents = () => {
    const [data, setData] = useState(null);

    useEffect(() => {
        fetchStudents().then(setData).catch(console.error);
    }, []);

    if (!data) return <div>Loading debug data...</div>;

    return (
        <div className="p-4 bg-gray-100 overflow-auto h-screen">
            <pre className="text-xs">{JSON.stringify(data, null, 2)}</pre>
        </div>
    );
};

export default DebugStudents;
