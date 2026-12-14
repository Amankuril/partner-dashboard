/** A partner as the dashboard reads it: the bank account is masked. */
export function partnerView(p) {
  const o = p.toObject ? p.toObject() : { ...p };
  const acc = String(o.accountNumber || '');
  return {
    id: String(o._id),
    type: o.type,
    phone: o.phone,
    status: o.status,
    businessName: o.businessName,
    description: o.description,
    logo: o.logo,
    storeType: o.storeType,
    ownerName: o.ownerName,
    ownerEmail: o.ownerEmail,
    ownerImage: o.ownerImage,
    primaryContactNumber: o.primaryContactNumber,
    referralCode: o.referralCode,
    bank: {
      bankName: o.bankName || '',
      accountHolderName: o.accountHolderName || '',
      accountNumberMasked: acc ? `•••• ${acc.slice(-4)}` : '',
      ifscCode: o.ifscCode || '',
      accountType: o.accountType || 'savings',
      upiId: o.upiId || '',
      updatedAt: o.bankUpdatedAt || null,
    },
    walletBalance: o.walletBalance || 0,
    currentOutletId: o.currentOutletId ? String(o.currentOutletId) : null,
    themeMode: o.themeMode,
    alertSettings: o.alertSettings,
    createdAt: o.createdAt,
    approvedAt: o.approvedAt,
  };
}
