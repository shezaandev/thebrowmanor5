import React, { useState } from 'react';
import { reauthenticateWithCredential, EmailAuthProvider, updateEmail, updatePassword } from 'firebase/auth';
import { auth } from '../../lib/firebase';
import { X, Settings, Mail, Lock, ShieldAlert, CheckCircle, RefreshCw, AlertTriangle } from 'lucide-react';

interface AccountSettingsModalProps {
  onClose: () => void;
  onEmailUpdated: (newEmail: string) => void;
}

export default function AccountSettingsModal({ onClose, onEmailUpdated }: AccountSettingsModalProps) {
  // Section A: Email form state
  const [newEmail, setNewEmail] = useState('');
  const [emailCurrentPassword, setEmailCurrentPassword] = useState('');
  const [emailLoading, setEmailLoading] = useState(false);
  const [emailSuccess, setEmailSuccess] = useState<string | null>(null);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [showEmailConfirm, setShowEmailConfirm] = useState(false);

  // Section B: Password form state
  const [pwdCurrentPassword, setPwdCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordLoading, setPasswordLoading] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [confirmPasswordTouched, setConfirmPasswordTouched] = useState(false);

  // Email regex validation
  const emailRegex = /\S+@\S+\.\S+/;
  const isEmailInputValid = emailRegex.test(newEmail);
  const isEmailFormValid = isEmailInputValid && emailCurrentPassword.length > 0;

  // Password validation
  const isPasswordFormValid =
    pwdCurrentPassword.length > 0 &&
    newPassword.length >= 8 &&
    confirmPassword === newPassword;

  // Touch triggers
  const showMatchError = confirmPasswordTouched && confirmPassword !== '' && confirmPassword !== newPassword;

  // Error mappings
  const mapFirebaseError = (error: any): string => {
    console.error('Firebase Auth Exception details:', error);
    const code = error?.code;
    switch (code) {
      case 'auth/wrong-password':
      case 'auth/invalid-credential':
        return 'Current password is incorrect. Please try again.';
      case 'auth/email-already-in-use':
        return 'This email is already associated with another account.';
      case 'auth/invalid-email':
        return 'Please enter a valid email address.';
      case 'auth/weak-password':
        return 'Password must be at least 8 characters.';
      case 'auth/requires-recent-login':
        return 'For security, please log out and log back in before changing your email or password, then try again.';
      case 'auth/too-many-requests':
        return 'Too many attempts. Please wait a few minutes and try again.';
      default:
        return 'Something went wrong. Please try again.';
    }
  };

  const handleEmailSubmitAttempt = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isEmailFormValid) return;
    setEmailError(null);
    setEmailSuccess(null);
    setShowEmailConfirm(true);
  };

  const cancelEmailSubmit = () => {
    setShowEmailConfirm(false);
  };

  const handleUpdateEmailConfirm = async () => {
    if (!auth.currentUser || !auth.currentUser.email) {
      setEmailError('You must be logged in to perform this action.');
      setShowEmailConfirm(false);
      return;
    }

    setEmailLoading(true);
    setEmailError(null);
    setEmailSuccess(null);

    try {
      // Re-authenticate first using the current email (not the newly typed one)
      const credential = EmailAuthProvider.credential(auth.currentUser.email, emailCurrentPassword);
      await reauthenticateWithCredential(auth.currentUser, credential);

      // Perform email update
      await updateEmail(auth.currentUser, newEmail);

      // Reload auth to align state
      await auth.currentUser.reload();
      const updatedEmail = auth.currentUser.email || newEmail;

      // Log the action to trigger ui refresh in layout
      onEmailUpdated(updatedEmail);

      setEmailSuccess(`Your email has been updated to ${updatedEmail}. Please use this email next time you log in.`);
      setNewEmail('');
      setEmailCurrentPassword('');
    } catch (err: any) {
      setEmailError(mapFirebaseError(err));
    } finally {
      setEmailLoading(false);
      setShowEmailConfirm(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isPasswordFormValid) return;

    if (!auth.currentUser || !auth.currentUser.email) {
      setPasswordError('You must be logged in to perform this action.');
      return;
    }

    setPasswordLoading(true);
    setPasswordError(null);
    setPasswordSuccess(null);

    // Capture fields we will clear immediately afterwards
    const currentPwdToVerify = pwdCurrentPassword;
    const newPwdToSet = newPassword;

    try {
      // Re-authenticate
      const credential = EmailAuthProvider.credential(auth.currentUser.email, currentPwdToVerify);
      await reauthenticateWithCredential(auth.currentUser, credential);

      // Update password
      await updatePassword(auth.currentUser, newPwdToSet);

      setPasswordSuccess('Your password has been updated successfully.');
      
      // Clear all state immediately
      setPwdCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setConfirmPasswordTouched(false);
    } catch (err: any) {
      setPasswordError(mapFirebaseError(err));
    } finally {
      setPasswordLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-charcoal/45 backdrop-blur-sm px-4">
      <div className="bg-white border border-cream-dark/20 rounded-xl shadow-xl max-w-lg w-full p-6 sm:p-8 space-y-6 relative max-h-[90vh] overflow-y-auto animate-fade-in font-sans">
        
        {/* Close Button Button */}
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 text-charcoal-light/50 hover:text-charcoal transition-colors cursor-pointer"
          aria-label="Close"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="flex items-center gap-2.5 border-b pb-4 border-cream-dark/25">
          <div className="w-8 h-8 bg-sage/10 rounded-xs flex items-center justify-center text-sage">
            <Settings className="w-4 h-4" />
          </div>
          <div>
            <h2 className="serif text-xl sm:text-2xl text-charcoal font-semibold leading-tight">Account Settings</h2>
            <p className="text-[10.5px] text-charcoal-light/60 font-sans tracking-wide uppercase mt-0.5">Admin Profile Management</p>
          </div>
        </div>

        {/* SECTION A: Change Email */}
        <div className="p-4 sm:p-5 border border-cream-dark/30 rounded-lg bg-cream-light/5 space-y-4">
          <div className="flex items-center gap-2 text-charcoal font-semibold text-sm">
            <Mail className="w-4 h-4 text-sage" />
            <span>Change Login Email</span>
          </div>

          {emailSuccess && (
            <div className="p-3 bg-sage/10 border border-sage/20 text-sage rounded-xs text-[11px] flex items-start gap-2 animate-fade-in font-medium">
              <CheckCircle className="w-4 h-4 shrink-0 text-sage mt-0.5" />
              <span>{emailSuccess}</span>
            </div>
          )}

          {emailError && (
            <div className="p-3 bg-rose/5 border border-rose/15 text-rose rounded-xs text-[11px] flex items-start gap-2 animate-fade-in font-medium">
              <ShieldAlert className="w-4 h-4 shrink-0 text-rose mt-0.5" />
              <span>{emailError}</span>
            </div>
          )}

          {showEmailConfirm ? (
            <div className="p-4 bg-amber-500/5 border border-amber-500/25 rounded-xs space-y-3 animate-fade-in">
              <div className="flex gap-2 items-start shrink-0">
                <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                <p className="text-xs text-charcoal-light leading-relaxed">
                  Are you sure you want to change your login email to <strong className="text-charcoal font-medium">{newEmail}</strong>? You will need to use this new email to log in going forward.
                </p>
              </div>
              <div className="flex gap-3 justify-end pt-1">
                <button
                  type="button"
                  onClick={cancelEmailSubmit}
                  className="px-3 py-1.5 border border-cream-dark/60 text-xs font-sans font-semibold uppercase tracking-wider rounded-xs hover:bg-cream-light cursor-pointer text-charcoal"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleUpdateEmailConfirm}
                  disabled={emailLoading}
                  className="px-4 py-1.5 bg-sage hover:bg-sage-dark text-cream text-xs font-sans font-semibold uppercase tracking-wider rounded-xs transition-colors cursor-pointer flex items-center gap-1.5"
                >
                  {emailLoading && <RefreshCw className="w-3 h-3 animate-spin" />}
                  <span>Confirm</span>
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleEmailSubmitAttempt} className="space-y-3">
              <div>
                <label className="block text-[11px] font-bold text-charcoal/60 uppercase tracking-wider mb-1.5">
                  New Email Address
                </label>
                <input
                  type="email"
                  required
                  placeholder="name@example.com"
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-cream-dark/60 rounded-xs bg-cream-light/10 focus:border-sage focus:outline-hidden text-charcoal font-sans"
                />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-charcoal/60 uppercase tracking-wider mb-1.5">
                  Current Password
                </label>
                <input
                  type="password"
                  required
                  placeholder="••••••••"
                  value={emailCurrentPassword}
                  onChange={(e) => setEmailCurrentPassword(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-cream-dark/60 rounded-xs bg-cream-light/10 focus:border-sage focus:outline-hidden text-charcoal font-sans"
                />
              </div>

              <div className="pt-1">
                <button
                  type="submit"
                  disabled={!isEmailFormValid || emailLoading}
                  className="w-full py-2 bg-sage hover:bg-sage-dark disabled:bg-cream-dark/40 disabled:text-charcoal-light/40 disabled:cursor-not-allowed text-cream text-xs font-sans font-semibold uppercase tracking-wider rounded-xs transition-colors cursor-pointer flex items-center justify-center gap-1.5"
                >
                  {emailLoading && <RefreshCw className="w-3 h-3 animate-spin" />}
                  <span>Update Email</span>
                </button>
              </div>
            </form>
          )}
        </div>

        {/* SECTION B: Change Password */}
        <div className="p-4 sm:p-5 border border-cream-dark/30 rounded-lg bg-cream-light/5 space-y-4">
          <div className="flex items-center gap-2 text-charcoal font-semibold text-sm">
            <Lock className="w-4 h-4 text-sage" />
            <span>Change Login Password</span>
          </div>

          {passwordSuccess && (
            <div className="p-3 bg-sage/10 border border-sage/20 text-sage rounded-xs text-[11px] flex items-start gap-2 animate-fade-in font-medium">
              <CheckCircle className="w-4 h-4 shrink-0 text-sage mt-0.5" />
              <span>{passwordSuccess}</span>
            </div>
          )}

          {passwordError && (
            <div className="p-3 bg-rose/5 border border-rose/15 text-rose rounded-xs text-[11px] flex items-start gap-2 animate-fade-in font-medium">
              <ShieldAlert className="w-4 h-4 shrink-0 text-rose mt-0.5" />
              <span>{passwordError}</span>
            </div>
          )}

          <form onSubmit={handleUpdatePassword} className="space-y-3">
            <div>
              <label className="block text-[11px] font-bold text-charcoal/60 uppercase tracking-wider mb-1.5">
                Current Password
              </label>
              <input
                type="password"
                required
                placeholder="••••••••"
                value={pwdCurrentPassword}
                onChange={(e) => setPwdCurrentPassword(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-cream-dark/60 rounded-xs bg-cream-light/10 focus:border-sage focus:outline-hidden text-charcoal font-sans"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-charcoal/60 uppercase tracking-wider mb-1.5 flex items-center justify-between">
                <span>New Password</span>
                <span className="text-[9px] font-normal lowercase tracking-normal text-charcoal-light/60">Minimum 8 chars</span>
              </label>
              <input
                type="password"
                required
                placeholder="••••••••"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-cream-dark/60 rounded-xs bg-cream-light/10 focus:border-sage focus:outline-hidden text-charcoal font-sans"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold text-charcoal/60 uppercase tracking-wider mb-1.5">
                Confirm New Password
              </label>
              <input
                type="password"
                required
                placeholder="••••••••"
                value={confirmPassword}
                onBlur={() => setConfirmPasswordTouched(true)}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  if (!confirmPasswordTouched) {
                    setConfirmPasswordTouched(true);
                  }
                }}
                className={`w-full px-3 py-2 text-sm border rounded-xs bg-cream-light/10 focus:outline-hidden text-charcoal font-sans ${
                  showMatchError ? 'border-rose focus:border-rose' : 'border-cream-dark/60 focus:border-sage'
                }`}
              />
              {showMatchError && (
                <p className="text-[10px] text-rose font-sans font-medium mt-1 animate-fade-in">
                  Passwords do not match
                </p>
              )}
            </div>

            <div className="pt-1">
              <button
                type="submit"
                disabled={!isPasswordFormValid || passwordLoading}
                className="w-full py-2 bg-sage hover:bg-sage-dark disabled:bg-cream-dark/40 disabled:text-charcoal-light/40 disabled:cursor-not-allowed text-cream text-xs font-sans font-semibold uppercase tracking-wider rounded-xs transition-colors cursor-pointer flex items-center justify-center gap-1.5"
              >
                {passwordLoading && <RefreshCw className="w-3 h-3 animate-spin" />}
                <span>Update Password</span>
              </button>
            </div>
          </form>
        </div>

        {/* Footer/Close Row */}
        <div className="flex justify-end pt-2 border-t border-cream-dark/25">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 bg-cream/35 border border-cream-dark/60 text-charcoal text-xs font-sans font-semibold uppercase tracking-widest hover:bg-cream transition-colors rounded-xs cursor-pointer shadow-3xs"
          >
            Close Settings
          </button>
        </div>

      </div>
    </div>
  );
}
