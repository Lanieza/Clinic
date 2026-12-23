'use client';

import React, { useEffect, useState, useRef } from 'react';
import { supabase } from '../../src/lib/supabase';
import html2canvas from 'html2canvas';
import {
  Plus, Search, Receipt, Copy, CheckCircle2, AlertCircle,
  Download, Ban, Phone, MessageCircle, ShieldCheck, FileSpreadsheet,
  Pencil, Trash2, Lock, LogOut, KeyRound, Eye, EyeOff
} from 'lucide-react';

// Set Dr. Godinez's admin email here so only his account sees the Delete button
const ADMIN_EMAIL = 'laniezalopez16@gmail.com';

interface Payment {
  id: string;
  patient_id: string;
  amount_paid: number;
  payment_method: string;
  status: 'valid' | 'voided';
  void_reason: string | null;
  created_at: string;
}

interface Patient {
  id: string;
  full_name: string;
  phone_number: string | null;
  messenger_link: string | null;
  treatment_note: string;
  total_fee: number;
  created_at: string;
  payments?: Payment[];
}

export default function DentalLedgerApp() {
  // Auth State
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);
  const [loginError, setLoginError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  // Forgot Password (Login Screen) State
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetError, setResetError] = useState('');
  const [resetSuccess, setResetSuccess] = useState('');
  const [sendingReset, setSendingReset] = useState(false);

  // Change Password Modal State (Logged-in)
  const [showChangePassword, setShowChangePassword] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [passwordSuccess, setPasswordSuccess] = useState('');
  const [updatingPassword, setUpdatingPassword] = useState(false);

  // App State
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Add Patient Modal State
  const [showAddPatient, setShowAddPatient] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPhone, setNewPhone] = useState('');
  const [newMessenger, setNewMessenger] = useState('');
  const [newTreatment, setNewTreatment] = useState('');
  const [newFee, setNewFee] = useState('');

  // Edit Patient Modal State
  const [editTarget, setEditTarget] = useState<Patient | null>(null);
  const [editName, setEditName] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editMessenger, setEditMessenger] = useState('');
  const [editTreatment, setEditTreatment] = useState('');
  const [editFee, setEditFee] = useState('');

  // Log Payment Modal State
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [payAmount, setPayAmount] = useState('');
  const [payMethod, setPayMethod] = useState('Cash');

  // Digital Receipt Modal State
  const [receiptData, setReceiptData] = useState<{
    patientName: string;
    treatment: string;
    amountPaid: number;
    remainingBalance: number;
    method: string;
    date: string;
    receiptId: string;
  } | null>(null);
  const receiptRef = useRef<HTMLDivElement>(null);

  // Void Payment Modal State
  const [voidTarget, setVoidTarget] = useState<Payment | null>(null);
  const [voidReason, setVoidReason] = useState('');

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUserEmail(session?.user?.email ?? null);
      setAuthChecking(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserEmail(session?.user?.email ?? null);
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoggingIn(true);
    setLoginError('');
    const { error } = await supabase.auth.signInWithPassword({
      email: loginEmail.trim(),
      password: loginPassword,
    });
    if (error) {
      setLoginError('Invalid email or password. Please try again.');
    }
    setLoggingIn(false);
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setResetError('');
    setResetSuccess('');
    setSendingReset(true);

    const targetEmail = (resetEmail || loginEmail).trim();
    const redirectTo =
      typeof window !== 'undefined' ? `${window.location.origin}/reset-password` : undefined;

    const { error } = await supabase.auth.resetPasswordForEmail(targetEmail, {
      redirectTo,
    });

    if (error) {
      setResetError(error.message || 'Could not send reset link. Please try again.');
    } else {
      setResetSuccess('Password reset link sent! Check your email inbox (and spam folder).');
    }
    setSendingReset(false);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setPatients([]);
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError('');
    setPasswordSuccess('');

    if (newPassword.length < 6) {
      setPasswordError('Password must be at least 6 characters long.');
      return;
    }

    if (newPassword !== confirmPassword) {
      setPasswordError('Passwords do not match.');
      return;
    }

    setUpdatingPassword(true);
    const { error } = await supabase.auth.updateUser({ password: newPassword });

    if (error) {
      setPasswordError(error.message || 'Failed to update password. Please try again.');
    } else {
      setPasswordSuccess('Password updated successfully!');
      setNewPassword('');
      setConfirmPassword('');
      setShowNewPassword(false);
      setShowConfirmPassword(false);
      setTimeout(() => {
        setShowChangePassword(false);
        setPasswordSuccess('');
      }, 1500);
    }
    setUpdatingPassword(false);
  };

  const closeChangePasswordModal = () => {
    setShowChangePassword(false);
    setNewPassword('');
    setConfirmPassword('');
    setShowNewPassword(false);
    setShowConfirmPassword(false);
    setPasswordError('');
    setPasswordSuccess('');
  };

  const fetchPatients = async () => {
    setLoading(true);
    const { data, error } = await supabase
      .from('patients')
      .select('*, payments(*)')
      .order('created_at', { ascending: false });

    if (!error && data) {
      setPatients(data as Patient[]);
    }
    setLoading(false);
  };

  useEffect(() => {
    if (userEmail) {
      fetchPatients();
    }
  }, [userEmail]);

  const isAdmin = userEmail?.toLowerCase() === ADMIN_EMAIL.toLowerCase();

  const getValidPaid = (p: Patient) =>
    (p.payments || [])
      .filter((pay) => pay.status === 'valid')
      .reduce((sum, pay) => sum + Number(pay.amount_paid), 0);

  const getBalance = (p: Patient) => Number(p.total_fee) - getValidPaid(p);

  const totalCollectible = patients.reduce((sum, p) => sum + Math.max(0, getBalance(p)), 0);
  const totalCollected = patients.reduce((sum, p) => sum + getValidPaid(p), 0);

  const handleAddPatient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName || !newTreatment || !newFee) return;

    const { error } = await supabase.from('patients').insert([
      {
        full_name: newName,
        phone_number: newPhone || null,
        messenger_link: newMessenger || null,
        treatment_note: newTreatment,
        total_fee: parseFloat(newFee),
      },
    ]);

    if (!error) {
      setNewName('');
      setNewPhone('');
      setNewMessenger('');
      setNewTreatment('');
      setNewFee('');
      setShowAddPatient(false);
      fetchPatients();
    } else {
      alert('Error adding patient: ' + error.message);
    }
  };

  const openEditModal = (p: Patient) => {
    setEditTarget(p);
    setEditName(p.full_name);
    setEditPhone(p.phone_number || '');
    setEditMessenger(p.messenger_link || '');
    setEditTreatment(p.treatment_note);
    setEditFee(String(p.total_fee));
  };

  const handleEditPatient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editTarget || !editName || !editTreatment || !editFee) return;

    const { error } = await supabase
      .from('patients')
      .update({
        full_name: editName,
        phone_number: editPhone || null,
        messenger_link: editMessenger || null,
        treatment_note: editTreatment,
        total_fee: parseFloat(editFee),
      })
      .eq('id', editTarget.id);

    if (!error) {
      setEditTarget(null);
      fetchPatients();
    } else {
      alert('Error updating patient: ' + error.message);
    }
  };

  const handleDeletePatient = async (p: Patient) => {
    if (!isAdmin) return;
    if (!confirm(`Delete patient account for ${p.full_name}? This cannot be undone.`)) return;

    const { error } = await supabase.from('patients').delete().eq('id', p.id);
    if (!error) {
      fetchPatients();
    } else {
      alert('Cannot delete patient with existing payment history. Void payments first if needed.');
    }
  };

  const handleLogPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPatient || !payAmount) return;
    const amount = parseFloat(payAmount);
    if (amount <= 0) return;

    const { data, error } = await supabase
      .from('payments')
      .insert([
        {
          patient_id: selectedPatient.id,
          amount_paid: amount,
          payment_method: payMethod,
          status: 'valid',
        },
      ])
      .select()
      .single();

    if (!error && data) {
      const updatedBalance = Math.max(0, getBalance(selectedPatient) - amount);
      setReceiptData({
        patientName: selectedPatient.full_name,
        treatment: selectedPatient.treatment_note,
        amountPaid: amount,
        remainingBalance: updatedBalance,
        method: payMethod,
        date: new Date().toLocaleString('en-PH', { dateStyle: 'medium', timeStyle: 'short' }),
        receiptId: data.id.slice(0, 8).toUpperCase(),
      });
      setSelectedPatient(null);
      setPayAmount('');
      fetchPatients();
    } else {
      alert('Error logging payment: ' + error?.message);
    }
  };

  const handleVoidPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!voidTarget || !voidReason.trim()) return;

    const { error } = await supabase
      .from('payments')
      .update({ status: 'voided', void_reason: voidReason.trim() })
      .eq('id', voidTarget.id);

    if (!error) {
      setVoidTarget(null);
      setVoidReason('');
      fetchPatients();
    } else {
      alert('Error voiding payment: ' + error.message);
    }
  };

  const downloadReceiptImage = async () => {
    if (!receiptRef.current) return;
    const canvas = await html2canvas(receiptRef.current, { scale: 2 });
    const link = document.createElement('a');
    link.download = `Godinez-Receipt-${receiptData?.receiptId}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  const copyReminder = (p: Patient) => {
    const bal = getBalance(p).toLocaleString('en-PH', { minimumFractionDigits: 2 });
    const msg = `Maayong adlaw ${p.full_name}! Friendly reminder gikan sa Godinez Dental Clinic bahin sa imong remaining balance nga ₱${bal} para sa ${p.treatment_note}. Salamat kaayo!`;
    navigator.clipboard.writeText(msg);
    setCopiedId(p.id);
    setTimeout(() => setCopiedId(null), 2500);
  };

  const exportCSV = () => {
    const headers = ['Patient Name,Phone,Treatment,Total Fee,Total Paid,Remaining Balance'];
    const rows = patients.map((p) =>
      `"${p.full_name}","${p.phone_number || ''}","${p.treatment_note}",${p.total_fee},${getValidPaid(p)},${getBalance(p)}`
    );
    const blob = new Blob([headers.concat(rows).join('\n')], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Godinez-Clinic-Balances-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  };

  // 1. Loading Session Check
  if (authChecking) {
    return <div className="min-h-screen flex items-center justify-center bg-slate-50 text-slate-500">Checking clinic access...</div>;
  }

  // 2. Private Login Screen (Blocks unauthorized public access)
  if (!userEmail) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
        <div className="bg-white max-w-sm w-full rounded-2xl shadow-xl border border-slate-200 p-7 space-y-5">
          <div className="text-center space-y-1">
            <div className="w-12 h-12 bg-teal-100 text-teal-700 rounded-full flex items-center justify-center mx-auto mb-2">
              <Lock className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-extrabold text-slate-900">Godinez Dental Clinic</h1>
            <p className="text-xs text-slate-500">Authorized Clinic Staff & Doctor Login Only</p>
          </div>

          {!showForgotPassword ? (
            <form onSubmit={handleLogin} className="space-y-4">
              {loginError && (
                <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs p-3 rounded-lg">
                  {loginError}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Clinic Email</label>
                <input
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="godinez@clinic.com"
                  className="w-full text-slate-900 placeholder:text-slate-400 border border-slate-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-slate-600">Password</label>
                  <button
                    type="button"
                    onClick={() => {
                      setResetEmail(loginEmail);
                      setResetError('');
                      setResetSuccess('');
                      setShowForgotPassword(true);
                    }}
                    className="text-xs font-semibold text-teal-700 hover:underline"
                  >
                    Forgot Password?
                  </button>
                </div>
                <div className="relative">
                  <input
                    type={showLoginPassword ? 'text' : 'password'}
                    required
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full text-slate-900 placeholder:text-slate-400 border border-slate-300 rounded-lg pl-3 pr-10 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                  <button
                    type="button"
                    onClick={() => setShowLoginPassword((prev) => !prev)}
                    aria-label={showLoginPassword ? 'Hide password' : 'Show password'}
                    title={showLoginPassword ? 'Hide password' : 'Show password'}
                    className="text-slate-400 hover:text-slate-700 absolute right-3 top-1/2 -translate-y-1/2"
                  >
                    {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loggingIn}
                className="w-full py-2.5 bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold rounded-xl shadow transition disabled:opacity-50"
              >
                {loggingIn ? 'Signing in...' : 'Access Clinic Ledger'}
              </button>
            </form>
          ) : (
            <form onSubmit={handleForgotPassword} className="space-y-4">
              <p className="text-xs text-slate-600">
                Enter your clinic email and we&apos;ll send a link to reset your password.
              </p>

              {resetError && (
                <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs p-3 rounded-lg">
                  {resetError}
                </div>
              )}

              {resetSuccess && (
                <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs p-3 rounded-lg flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  {resetSuccess}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Clinic Email</label>
                <input
                  type="email"
                  required
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  placeholder="godinez@clinic.com"
                  className="w-full text-slate-900 placeholder:text-slate-400 border border-slate-300 rounded-lg px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <button
                type="submit"
                disabled={sendingReset}
                className="w-full py-2.5 bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold rounded-xl shadow transition disabled:opacity-50"
              >
                {sendingReset ? 'Sending link...' : 'Send Reset Link'}
              </button>

              <button
                type="button"
                onClick={() => setShowForgotPassword(false)}
                className="w-full py-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800"
              >
                Back to Sign In
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  const filteredPatients = patients.filter(
    (p) =>
      p.full_name.toLowerCase().includes(search.toLowerCase()) ||
      p.treatment_note.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 pb-16">
      {/* Top Navbar */}
      <header className="bg-teal-700 text-white px-6 py-4 shadow-md flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight flex items-center gap-2">
            <ShieldCheck className="w-6 h-6 text-teal-200" />
            Godinez Dental Clinic — Balance & Receipt Ledger
          </h1>
          <p className="text-xs text-teal-100">
            Logged in as: <strong>{isAdmin ? 'Dr. Godinez (Admin)' : 'Clinic Secretary'}</strong>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={exportCSV}
            className="bg-teal-800 hover:bg-teal-900 text-xs font-medium px-3 py-2 rounded-lg flex items-center gap-1.5 transition"
          >
            <FileSpreadsheet className="w-4 h-4" /> Export Excel Backup
          </button>
          <button
            onClick={() => setShowAddPatient(true)}
            className="bg-white text-teal-800 hover:bg-teal-50 text-sm font-semibold px-4 py-2 rounded-lg flex items-center gap-1.5 shadow transition"
          >
            <Plus className="w-4 h-4" /> New Patient Account
          </button>
          <button
            onClick={() => setShowChangePassword(true)}
            className="bg-teal-900/60 hover:bg-teal-900 text-xs font-medium px-3 py-2 rounded-lg flex items-center gap-1.5 transition"
            title="Change Password"
          >
            <KeyRound className="w-4 h-4" /> Change Password
          </button>
          <button
            onClick={handleLogout}
            className="bg-teal-900/60 hover:bg-teal-900 text-xs font-medium px-3 py-2 rounded-lg flex items-center gap-1.5 transition"
            title="Sign out"
          >
            <LogOut className="w-4 h-4" /> Sign Out
          </button>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 mt-6 space-y-6">
        {/* Dashboard Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wider text-rose-600">
              Total Unpaid Balances (Collectibles)
            </p>
            <p className="text-3xl font-extrabold text-slate-900 mt-1">
              ₱{totalCollectible.toLocaleString('en-PH', { minimumFractionDigits: 2 })}
            </p>
            <p className="text-xs text-slate-500 mt-1">Across patients with open balances</p>
          </div>

          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-600">
              Total Verified Collections
            </p>
            <p className="text-3xl font-extrabold text-slate-900 mt-1">
              ₱{totalCollected.toLocaleString('en-PH', { minimumFractionDigits: 2 })}
            </p>
            <p className="text-xs text-slate-500 mt-1">Locked & tamper-proof audit trail</p>
          </div>

          <div className="bg-white p-5 rounded-xl border border-slate-200 shadow-sm">
            <p className="text-xs font-semibold uppercase tracking-wider text-teal-700">
              Registered Patient Accounts
            </p>
            <p className="text-3xl font-extrabold text-slate-900 mt-1">{patients.length}</p>
            <p className="text-xs text-slate-500 mt-1">With contact database & receipt history</p>
          </div>
        </div>

        {/* Search Bar */}
        <div className="relative">
          <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-3" />
          <input
            type="text"
            placeholder="Search patient name or procedure (e.g., Braces, Root Canal)..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-11 pr-4 py-2.5 bg-white border border-slate-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
          />
        </div>

        {/* Patient List */}
        {loading ? (
          <p className="text-center text-slate-500 py-10">Loading clinic records...</p>
        ) : filteredPatients.length === 0 ? (
          <div className="bg-white rounded-xl border border-dashed border-slate-300 p-10 text-center">
            <p className="text-slate-600 font-medium">No patient records found yet.</p>
            <p className="text-sm text-slate-400 mt-1">Click &ldquo;New Patient Account&rdquo; above to add patient records.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredPatients.map((p) => {
              const paid = getValidPaid(p);
              const balance = getBalance(p);
              return (
                <div key={p.id} className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2.5">
                        <h2 className="text-lg font-bold text-slate-900">{p.full_name}</h2>
                        {balance <= 0 ? (
                          <span className="bg-emerald-100 text-emerald-800 text-xs font-semibold px-2.5 py-0.5 rounded-full">
                            Fully Paid
                          </span>
                        ) : (
                          <span className="bg-amber-100 text-amber-800 text-xs font-semibold px-2.5 py-0.5 rounded-full">
                            With Balance
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-slate-600 mt-0.5">{p.treatment_note}</p>
                      <div className="flex flex-wrap items-center gap-4 mt-2 text-xs text-slate-500">
                        <span className="flex items-center gap-1">
                          <Phone className="w-3.5 h-3.5" /> {p.phone_number || 'No phone saved'}
                        </span>
                        {p.messenger_link && (
                          <a
                            href={p.messenger_link}
                            target="_blank"
                            rel="noreferrer"
                            className="text-blue-600 hover:underline flex items-center gap-1"
                          >
                            <MessageCircle className="w-3.5 h-3.5" /> Open Messenger
                          </a>
                        )}
                      </div>
                    </div>

                    {/* Financial Numbers & Action Buttons */}
                    <div className="flex flex-col sm:items-end gap-2">
                      <div className="text-sm">
                        <span className="text-slate-500">Total: ₱{Number(p.total_fee).toLocaleString()}</span>
                        <span className="mx-2 text-slate-300">|</span>
                        <span className="text-emerald-700 font-medium">Paid: ₱{paid.toLocaleString()}</span>
                        <span className="mx-2 text-slate-300">|</span>
                        <span className="text-rose-600 font-bold text-base">
                          Balance: ₱{Math.max(0, balance).toLocaleString()}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 mt-1">
                        <button
                          onClick={() => openEditModal(p)}
                          className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold px-3 py-2 rounded-lg flex items-center gap-1.5 transition"
                        >
                          <Pencil className="w-3.5 h-3.5" /> Edit
                        </button>

                        {/* ONLY visible when Dr. Godinez is logged in */}
                        {isAdmin && (p.payments || []).length === 0 && (
                          <button
                            onClick={() => handleDeletePatient(p)}
                            className="bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-semibold px-3 py-2 rounded-lg flex items-center gap-1.5 transition"
                            title="Admin Only: Delete unused account"
                          >
                            <Trash2 className="w-3.5 h-3.5" /> Delete
                          </button>
                        )}

                        {balance > 0 && (
                          <button
                            onClick={() => copyReminder(p)}
                            className="bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold px-3 py-2 rounded-lg flex items-center gap-1.5 transition"
                          >
                            {copiedId === p.id ? (
                              <>
                                <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Copied Reminder!
                              </>
                            ) : (
                              <>
                                <Copy className="w-4 h-4" /> Copy Reminder
                              </>
                            )}
                          </button>
                        )}

                        <button
                          onClick={() => setSelectedPatient(p)}
                          className="bg-teal-700 hover:bg-teal-800 text-white text-xs font-semibold px-3.5 py-2 rounded-lg flex items-center gap-1.5 shadow-sm transition"
                        >
                          <Receipt className="w-4 h-4" /> Log Payment & Receipt
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Tamper-Proof Payment History Log */}
                  {p.payments && p.payments.length > 0 && (
                    <div className="mt-4 pt-3 border-t border-slate-100">
                      <p className="text-xs font-semibold text-slate-400 uppercase mb-2">
                        Payment Audit Log (Cannot Be Deleted)
                      </p>
                      <div className="space-y-1.5">
                        {p.payments.map((pay) => (
                          <div
                            key={pay.id}
                            className={`flex flex-wrap items-center justify-between text-xs px-3 py-2 rounded-lg ${
                              pay.status === 'voided'
                                ? 'bg-rose-50 text-rose-700 line-through'
                                : 'bg-slate-50 text-slate-700'
                            }`}
                          >
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-slate-400">#{pay.id.slice(0, 6).toUpperCase()}</span>
                              <span className="font-semibold">₱{Number(pay.amount_paid).toLocaleString()}</span>
                              <span>({pay.payment_method})</span>
                              <span className="text-slate-400">
                                • {new Date(pay.created_at).toLocaleDateString('en-PH')}
                              </span>
                              {pay.status === 'voided' && (
                                <span className="no-underline font-semibold text-rose-600">
                                  [VOIDED: {pay.void_reason}]
                                </span>
                              )}
                            </div>

                            {pay.status === 'valid' && (
                              <button
                                onClick={() => setVoidTarget(pay)}
                                className="text-slate-400 hover:text-rose-600 flex items-center gap-1"
                              >
                                <Ban className="w-3.5 h-3.5" /> Void
                              </button>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* MODAL 1: Add New Patient */}
      {showAddPatient && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <form onSubmit={handleAddPatient} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <h3 className="text-lg font-bold">New Patient Balance Account</h3>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Patient Full Name *</label>
              <input
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g., Maria Clara Santos"
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Mobile Number</label>
                <input
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="0917-123-4567"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Messenger Link (Optional)</label>
                <input
                  value={newMessenger}
                  onChange={(e) => setNewMessenger(e.target.value)}
                  placeholder="https://m.me"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Treatment / Procedure *</label>
              <input
                required
                value={newTreatment}
                onChange={(e) => setNewTreatment(e.target.value)}
                placeholder="e.g., Upper & Lower Braces Package"
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Total Agreed Fee (₱) *</label>
              <input
                required
                type="number"
                min="1"
                step="any"
                value={newFee}
                onChange={(e) => setNewFee(e.target.value)}
                placeholder="25000"
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddPatient(false)}
                className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-sm font-semibold bg-teal-700 text-white rounded-lg hover:bg-teal-800"
              >
                Save Account
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL 1B: Edit Existing Patient */}
      {editTarget && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <form onSubmit={handleEditPatient} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <h3 className="text-lg font-bold">Edit Patient Details</h3>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Patient Full Name *</label>
              <input
                required
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Mobile Number</label>
                <input
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  placeholder="0917-123-4567"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Messenger Link</label>
                <input
                  value={editMessenger}
                  onChange={(e) => setEditMessenger(e.target.value)}
                  placeholder="https://m.me"
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Treatment / Procedure *</label>
              <input
                required
                value={editTreatment}
                onChange={(e) => setEditTreatment(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Total Agreed Fee (₱) *</label>
              <input
                required
                type="number"
                min="1"
                step="any"
                value={editFee}
                onChange={(e) => setEditFee(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-sm font-semibold bg-teal-700 text-white rounded-lg hover:bg-teal-800"
              >
                Save Changes
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL 2: Log Payment */}
      {selectedPatient && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <form onSubmit={handleLogPayment} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <h3 className="text-lg font-bold">Record Payment — {selectedPatient.full_name}</h3>
            <p className="text-xs text-slate-500">
              Current Remaining Balance: <strong className="text-rose-600">₱{getBalance(selectedPatient).toLocaleString()}</strong>
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Amount Paid Today (₱) *</label>
              <input
                required
                type="number"
                min="1"
                step="any"
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                placeholder="1500"
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Payment Method</label>
              <select
                value={payMethod}
                onChange={(e) => setPayMethod(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
              >
                <option value="Cash">Cash</option>
                <option value="GCash">GCash</option>
                <option value="Bank Transfer">Bank Transfer</option>
              </select>
            </div>
            <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-xs text-amber-800 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>Once saved, this payment is permanently logged and cannot be deleted.</span>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSelectedPatient(null)}
                className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-sm font-semibold bg-teal-700 text-white rounded-lg hover:bg-teal-800"
              >
                Confirm & Generate Receipt
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL 3: Instant Digital Receipt Image Generator */}
      {receiptData && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-2xl">
            <div
              ref={receiptRef}
              className="bg-white border-2 border-slate-800 p-5 rounded-xl text-slate-900 space-y-3"
            >
              <div className="text-center border-b border-dashed border-slate-300 pb-3">
                <p className="text-xs font-bold uppercase tracking-widest text-teal-700">Official Digital Receipt</p>
                <h4 className="text-lg font-extrabold mt-0.5">GODINEZ DENTAL CLINIC</h4>
                <p className="text-[11px] text-slate-500">Ref #{receiptData.receiptId} • {receiptData.date}</p>
              </div>

              <div className="text-xs space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-slate-500">Patient:</span>
                  <span className="font-bold">{receiptData.patientName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Procedure:</span>
                  <span className="font-medium text-right max-w-[180px]">{receiptData.treatment}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-500">Method:</span>
                  <span>{receiptData.method}</span>
                </div>
              </div>

              <div className="border-t border-b border-dashed border-slate-300 py-3 space-y-1">
                <div className="flex justify-between text-sm">
                  <span className="font-semibold">Amount Paid:</span>
                  <span className="font-extrabold text-emerald-700">
                    ₱{receiptData.amountPaid.toLocaleString('en-PH', { minimumFractionDigits: 2 })}
                  </span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="font-semibold">Remaining Balance:</span>
                  <span className="font-extrabold text-rose-600">
                    ₱{receiptData.remainingBalance.toLocaleString('en-PH', { minimumFractionDigits: 2 })}
                  </span>
                </div>
              </div>

              <p className="text-[10px] text-center text-slate-400">
                Keep this digital copy as proof of payment. Thank you!
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <button
                onClick={downloadReceiptImage}
                className="w-full py-2.5 bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold rounded-xl flex items-center justify-center gap-2"
              >
                <Download className="w-4 h-4" /> Download Receipt Image (Send to Messenger)
              </button>
              <button
                onClick={() => setReceiptData(null)}
                className="w-full py-2 text-xs font-semibold text-slate-500 hover:text-slate-800"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 4: Void Payment with Audit Reason */}
      {voidTarget && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <form onSubmit={handleVoidPayment} className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-xl">
            <h3 className="text-lg font-bold text-rose-700">Void Payment Entry</h3>
            <p className="text-xs text-slate-600">
              For security, payments cannot be deleted. Voiding will strike out <strong>₱{Number(voidTarget.amount_paid).toLocaleString()}</strong> and keep a permanent audit log.
            </p>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Reason for Voiding *</label>
              <input
                required
                value={voidReason}
                onChange={(e) => setVoidReason(e.target.value)}
                placeholder="e.g., Wrong amount encoded (should be 1,000)"
                className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setVoidTarget(null)}
                className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-sm font-semibold bg-rose-600 text-white rounded-lg hover:bg-rose-700"
              >
                Confirm Void
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL 5: Change Password */}
      {showChangePassword && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <form onSubmit={handleChangePassword} className="bg-white rounded-2xl max-w-sm w-full p-6 space-y-4 shadow-xl">
            <div className="flex items-center gap-2">
              <KeyRound className="w-5 h-5 text-teal-700" />
              <h3 className="text-lg font-bold">Change Password</h3>
            </div>
            <p className="text-xs text-slate-500">
              Update the password for <strong>{userEmail}</strong>.
            </p>

            {passwordError && (
              <div className="bg-rose-50 border border-rose-200 text-rose-700 text-xs p-3 rounded-lg">
                {passwordError}
              </div>
            )}

            {passwordSuccess && (
              <div className="bg-emerald-50 border border-emerald-200 text-emerald-700 text-xs p-3 rounded-lg flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                {passwordSuccess}
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">New Password *</label>
              <div className="relative">
                <input
                  type={showNewPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="At least 6 characters"
                  className="w-full border border-slate-300 rounded-lg pl-3 pr-10 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword((prev) => !prev)}
                  aria-label={showNewPassword ? 'Hide new password' : 'Show new password'}
                  title={showNewPassword ? 'Hide new password' : 'Show new password'}
                  className="text-slate-400 hover:text-slate-700 absolute right-3 top-1/2 -translate-y-1/2"
                >
                  {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">Confirm New Password *</label>
              <div className="relative">
                <input
                  type={showConfirmPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  className="w-full border border-slate-300 rounded-lg pl-3 pr-10 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
                <button
                  type="button"
                  onClick={() => setShowConfirmPassword((prev) => !prev)}
                  aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                  title={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                  className="text-slate-400 hover:text-slate-700 absolute right-3 top-1/2 -translate-y-1/2"
                >
                  {showConfirmPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={closeChangePasswordModal}
                className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={updatingPassword}
                className="px-4 py-2 text-sm font-semibold bg-teal-700 text-white rounded-lg hover:bg-teal-800 disabled:opacity-50"
              >
                {updatingPassword ? 'Updating...' : 'Update Password'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
