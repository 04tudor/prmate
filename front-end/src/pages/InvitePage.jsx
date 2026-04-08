// import React, { useEffect, useState, useCallback } from 'react';
// import { useSearchParams, useNavigate } from 'react-router-dom';
// import { Loader2, CheckCircle, AlertCircle, LogIn, UserPlus } from 'lucide-react';
//
// export default function InvitePage({ theme, user, onLogin, onError, onSuccess }) {
//     const [searchParams] = useSearchParams();
//     const navigate = useNavigate();
//
//     const token = searchParams.get('token');
//
//     // status: 'loading' | 'pending' | 'accepting' | 'success' | 'error'
//     const [status, setStatus] = useState('loading');
//     const [message, setMessage] = useState('');
//
//     const handleAcceptInvitation = useCallback(async () => {
//         // Guard: should never be called without a token, but be safe.
//         if (!token) return;
//
//         setStatus('accepting');
//         try {
//             const res = await fetch(`/invitations/accept/${token}`, {
//                 method: 'POST',
//                 headers: { 'Content-Type': 'application/json' },
//                 credentials: 'include', // send session cookie / auth header
//             });
//
//             const data = await res.json();
//
//             if (res.ok && data.success) {
//                 setStatus('success');
//                 setMessage('Invitation accepted successfully! Welcome to PRmate.');
//                 onSuccess?.('Invitation accepted!');
//                 setTimeout(() => navigate('/dashboard'), 1800);
//             } else {
//                 // Surface the server's error message (e.g. "email mismatch", "expired")
//                 setStatus('error');
//                 setMessage(data.error || 'Failed to accept invitation.');
//                 onError?.(data.error);
//             }
//         } catch {
//             setStatus('error');
//             setMessage('Network error. Please check your connection and try again.');
//             onError?.('Network error while processing invitation.');
//         }
//     }, [token, navigate, onSuccess, onError]);
//
//     useEffect(() => {
//         if (!token) {
//             setStatus('error');
//             setMessage('Invalid invitation link. Please request a new one.');
//             return;
//         }
//
//         if (user) {
//             // User is already authenticated — try to accept immediately.
//             handleAcceptInvitation();
//         } else {
//             // Not logged in yet — show login/signup options.
//             setStatus('pending');
//         }
//         // handleAcceptInvitation is stable (useCallback) so it's safe in deps.
//     }, [token, user, handleAcceptInvitation]);
//
//     const bg = theme === 'light' ? 'bg-gray-50' : 'bg-gray-950';
//     const text = theme === 'light' ? 'text-gray-900' : 'text-white';
//
//     if (status === 'loading' || status === 'accepting') {
//         return (
//             <div className={`min-h-screen flex flex-col items-center justify-center gap-4 ${bg}`}>
//                 <Loader2 className="w-10 h-10 animate-spin text-purple-600" />
//                 {status === 'accepting' && (
//                     <p className={`text-sm ${theme === 'light' ? 'text-gray-500' : 'text-gray-400'}`}>
//                         Accepting your invitation…
//                     </p>
//                 )}
//             </div>
//         );
//     }
//
//     if (status === 'success') {
//         return (
//             <div className={`min-h-screen flex flex-col items-center justify-center gap-6 ${bg} ${text}`}>
//                 <CheckCircle className="w-20 h-20 text-green-500" />
//                 <h1 className="text-3xl font-bold">Welcome aboard!</h1>
//                 <p className="text-lg text-center max-w-md">{message}</p>
//             </div>
//         );
//     }
//
//     if (status === 'error') {
//         return (
//             <div className={`min-h-screen flex flex-col items-center justify-center gap-6 ${bg} ${text}`}>
//                 <AlertCircle className="w-20 h-20 text-red-500" />
//                 <h1 className="text-3xl font-bold">Invitation Issue</h1>
//                 <p className="text-center max-w-md text-gray-500">{message}</p>
//                 <button
//                     onClick={() => navigate('/')}
//                     className="px-6 py-3 bg-purple-600 hover:bg-purple-700 text-white rounded-xl transition"
//                 >
//                     Go to Homepage
//                 </button>
//             </div>
//         );
//     }
//
//     // status === 'pending': user is not logged in
//     return (
//         <div className={`min-h-screen flex items-center justify-center p-6 ${bg}`}>
//             <div className={`max-w-md w-full rounded-3xl shadow-xl p-10 text-center
//                 ${theme === 'light' ? 'bg-white' : 'bg-gray-900'}`}>
//
//                 <div className="mx-auto w-16 h-16 bg-purple-100 dark:bg-purple-900/50 rounded-2xl
//                     flex items-center justify-center mb-6">
//                     <UserPlus className="w-9 h-9 text-purple-600" />
//                 </div>
//
//                 <h1 className={`text-3xl font-bold mb-2 ${text}`}>You've been invited!</h1>
//                 <p className="text-gray-500 dark:text-gray-400 mb-10">
//                     Create an account or log in to join PRmate Code Reviewer.
//                 </p>
//
//                 <div className="space-y-4">
//                     {/* Signup: pass the token so the parent can redirect back after registration */}
//                     <button
//                         onClick={() => onLogin?.({ mode: 'signup', inviteToken: token })}
//                         className="w-full py-4 bg-purple-600 hover:bg-purple-700 text-white
//                             font-semibold rounded-2xl flex items-center justify-center gap-3 transition"
//                     >
//                         <UserPlus size={20} />
//                         Create New Account
//                     </button>
//
//                     {/* Login: same — token travels with the callback */}
//                     <button
//                         onClick={() => onLogin?.({ mode: 'login', inviteToken: token })}
//                         className={`w-full py-4 font-semibold rounded-2xl border transition
//                             ${theme === 'light'
//                             ? 'border-gray-300 hover:bg-gray-100 text-gray-800'
//                             : 'border-gray-700 hover:bg-gray-800 text-white'}`}
//                     >
//                         <LogIn size={20} className="inline mr-2" />
//                         I already have an account
//                     </button>
//                 </div>
//
//                 <p className="text-xs text-gray-500 mt-10">
//                     The invitation link will be applied automatically after you log in or sign up.
//                 </p>
//             </div>
//         </div>
//     );
// }