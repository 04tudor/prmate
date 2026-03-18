export default function Footer({ theme, user }) {
    const currentYear = new Date().getFullYear();

    // Logat — footer mic
    if (user) {
        return (
            <footer className={`relative z-10 backdrop-blur-lg border-t py-8 mt-16
                ${theme === 'light' ? 'bg-white/70 border-black/10' : 'bg-black/70 border-white/10'}`}>
                <div className="container mx-auto px-6 sm:px-10 text-center">
                    <div className={`text-sm ${theme === 'light' ? 'text-black/50' : 'text-white/50'}`}>
                        © {currentYear} PRmate. All rights reserved.
                    </div>
                </div>
            </footer>
        );
    }

    // Nelogat — footer complet
    return (
        <footer className={`relative z-10 ${
            theme === 'light' ? 'bg-white/70' : 'bg-black/70'
        } backdrop-blur-lg border-t ${
            theme === 'light' ? 'border-black/10' : 'border-white/10'
        } py-8 mt-16`}>
            <div className="container mx-auto px-6 sm:px-10 grid grid-cols-1 sm:grid-cols-3 gap-6 text-center items-start">
                <div className="flex flex-col items-center">
                    <div className="flex items-center gap-3 mb-4">
                        <img
                            src={theme === 'light' ? '/favicon-white.svg' : '/favicon.svg'}
                            alt=""
                            className="h-10 w-10 rounded-xl"
                        />
                        <span className="flex flex-col leading-tight">
                            <span className="text-xl font-black tracking-tight">
                                <span className={theme === 'light' ? 'text-black' : 'text-white'}>PR</span>
                                <span style={{ color: '#6b6cf5' }}>mate</span>
                            </span>
                            <span className="text-xs font-medium tracking-widest uppercase bg-gradient-to-r from-purple-400 to-blue-400 bg-clip-text text-transparent">
                                Code Reviewer
                            </span>
                        </span>
                    </div>
                    <p className={`text-base ${theme === 'light' ? 'text-black/80' : 'text-white/80'}`}>
                        Empowering developers through collaboration and intelligent code review.
                    </p>
                </div>
                <div className="flex flex-col items-center justify-center">
                    <h5 className={`text-xl font-bold mb-5 ${theme === 'light' ? 'text-black' : 'text-white'}`}>
                        Legal
                    </h5>
                    <div className="flex flex-col items-center gap-2">
                        <a
                            href="/terms"
                            className={`${theme === 'light' ? 'text-black/70 hover:text-black' : 'text-white/70 hover:text-white'} transition-colors text-base`}
                            aria-label="Terms and Conditions"
                        >
                            Terms and Conditions
                        </a>
                        <a
                            href="/privacy"
                            className={`${theme === 'light' ? 'text-black/70 hover:text-black' : 'text-white/70 hover:text-white'} transition-colors text-base`}
                            aria-label="Privacy Policy"
                        >
                            Privacy Policy
                        </a>
                    </div>
                </div>
                <div className="sm:col-start-3">
                    <h5 className={`text-xl font-bold mb-5 ${theme === 'light' ? 'text-black' : 'text-white'}`}>
                        Connect
                    </h5>
                    <div className="flex justify-center gap-6">
                        {[
                            { name: 'Twitter', url: '' },
                            { name: 'GitHub', url: '' },
                            { name: 'LinkedIn', url: '' }
                        ].map((platform) => (
                            <a key={platform.name} href={platform.url}
                               className={`${theme === 'light' ? 'text-black/70 hover:text-black' : 'text-white/70 hover:text-white'} transition-colors text-base`}
                               aria-label={platform.name}>
                                {platform.name}
                            </a>
                        ))}
                    </div>
                </div>
            </div>
            <div className={`text-center mt-6 text-sm ${theme === 'light' ? 'text-black/50' : 'text-white/50'}`}>
                © {currentYear} PRmate. All rights reserved.
            </div>
        </footer>
    );
}