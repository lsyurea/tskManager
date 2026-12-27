import './ChangePassword.css'
import { useState, useEffect } from 'react';
import { supabase } from "../../services/SupabaseClient"

function ChangePassword() {
    const [email, setEmail] = useState('');
    const [errorMessage, setErrorMessage] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);

    async function handleSubmit(event) {
        event.preventDefault();
        setErrorMessage('');
        setIsSubmitting(true);

        try {
            const { data, error } = await supabase.auth.resetPasswordForEmail(email);

            if (error) {
                setErrorMessage(error.message || 'Unable to send the reset email. Please try again.');
                return;
            }

            console.log('Password changed:', data);
            alert('Check your (junk) email for the password reset link!');
        } catch (error) {
            console.log(error);
            setErrorMessage('Unable to send the reset email. Please try again.');
        } finally {
            setIsSubmitting(false);
        }
    }

    useEffect(() => {
        const script1 = document.createElement('script');
        script1.src = 'https://unpkg.com/ionicons@7.1.0/dist/ionicons/ionicons.esm.js';
        script1.type = 'module';
        document.body.appendChild(script1);

        const script2 = document.createElement('script');
        script2.src = 'https://unpkg.com/ionicons@7.1.0/dist/ionicons/ionicons.js';
        script2.setAttribute('nomodule', '');
        document.body.appendChild(script2);

        return () => {
            // Cleanup script tags if necessary
            document.body.removeChild(script1);
            document.body.removeChild(script2);
        };
    }, []);

    return (
        <div className="wrapper-changepassword">
            <a href='/'><span className="icon-close"><ion-icon name="close"></ion-icon></span></a>
            <div className="form-box login">
                <h2>Change Password</h2>
                <form onSubmit={handleSubmit}>
                    <div className="input-box">
                        <span className="icon"><ion-icon name="mail"></ion-icon></span>
                        <input type="email" id="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
                        <label htmlFor="email">Enter your current email:</label>
                    </div>
                    {errorMessage && (
                        <p className="form-message" role="alert">{errorMessage}</p>
                    )}
                    <button type="submit" className="btn" disabled={isSubmitting}>Submit</button>
                    <div className="login-register">
                        <p>Don&apos;t have an account? Click to <a href="/signup">Sign up</a></p>
                        <p>Already have an account? Click to <a href="/login">Login</a></p>
                    </div>
                </form>
            </div>
        </div>
    );
}

export default ChangePassword;
