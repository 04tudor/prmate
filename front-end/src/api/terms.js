export async function getTermsAndConditionsHtml() {
    const response = await fetch(`${process.env.REACT_APP_BACKEND_URL}/terms/user`, {
        credentials: 'include',
        headers: {
            Accept: 'text/html'
        }
    });

    if (!response.ok) {
        const errorText = await response.text();
        throw new Error(errorText || 'Failed to load Terms and Conditions.');
    }

    return response.text();
}

export async function getPrivacyPolicyHtml() {
    const response = await fetch(`${process.env.REACT_APP_BACKEND_URL}/terms/privacy`, {
        credentials: 'include',
        headers: {
            Accept: 'text/html'
        }
    });

    if (!response.ok) {
        const errorText = await response.text();
        throw new Error(errorText || 'Failed to load Privacy Policy.');
    }

    return response.text();
}
