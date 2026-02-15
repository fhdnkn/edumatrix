import React from 'react';

class ErrorBoundary extends React.Component {
    constructor(props) {
        super(props);
        this.state = { hasError: false, error: null, errorInfo: null };
    }

    static getDerivedStateFromError(error) {
        return { hasError: true };
    }

    componentDidCatch(error, errorInfo) {
        console.error("Uncaught error:", error, errorInfo);
        this.setState({ error, errorInfo });
    }

    render() {
        if (this.state.hasError) {
            return (
                <div style={{
                    padding: '2rem',
                    textAlign: 'center',
                    fontFamily: 'system-ui, -apple-system, sans-serif',
                    maxWidth: '800px',
                    margin: '0 auto',
                    direction: 'rtl'
                }}>
                    <div style={{ fontSize: '3rem', marginBottom: '1rem' }}>⚠️</div>
                    <h1 style={{ fontSize: '1.5rem', fontWeight: 'bold', marginBottom: '1rem', color: '#dc2626' }}>
                        حدث خطأ غير متوقع
                    </h1>
                    <p style={{ color: '#4b5563', marginBottom: '2rem' }}>
                        نعتذر، حدثت مشكلة أدت إلى توقف التطبيق. يرجى محاولة تحديث الصفحة.
                    </p>

                    <button
                        onClick={() => window.location.reload()}
                        style={{
                            backgroundColor: '#2563eb',
                            color: 'white',
                            border: 'none',
                            padding: '0.75rem 1.5rem',
                            borderRadius: '0.5rem',
                            cursor: 'pointer',
                            fontSize: '1rem',
                            fontWeight: 'bold'
                        }}
                    >
                        تحديث الصفحة
                    </button>

                    {this.state.error && (
                        <div style={{
                            marginTop: '2rem',
                            textAlign: 'left',
                            direction: 'ltr',
                            background: '#f3f4f6',
                            padding: '1rem',
                            borderRadius: '0.5rem',
                            overflow: 'auto',
                            maxHeight: '300px',
                            border: '1px solid #e5e7eb'
                        }}>
                            <details>
                                <summary style={{ cursor: 'pointer', fontWeight: 'bold', color: '#374151' }}>
                                    تفاصيل الخطأ (للمطورين)
                                </summary>
                                <pre style={{ marginTop: '0.5rem', fontSize: '0.875rem', color: '#ef4444' }}>
                                    {this.state.error.toString()}
                                </pre>
                                <pre style={{ marginTop: '0.5rem', fontSize: '0.75rem', color: '#6b7280' }}>
                                    {this.state.errorInfo?.componentStack}
                                </pre>
                            </details>
                        </div>
                    )}
                </div>
            );
        }

        return this.props.children;
    }
}

export default ErrorBoundary;
