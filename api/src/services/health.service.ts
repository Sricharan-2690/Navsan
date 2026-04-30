export function checkHealth() {
    return {
        status: 'OK',
        timestamp: new Date().toISOString()
    };
}