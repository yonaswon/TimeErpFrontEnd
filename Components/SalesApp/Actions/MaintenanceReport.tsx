"use client";
import { useState, useEffect, useRef } from "react";
import {
  X,
  Loader2,
  User,
  Phone,
  FileText,
  Image,
  Calendar,
  Shield,
  CreditCard,
  Upload,
  Package,
  Hash,
  Scan,
  AlertCircle,
} from "lucide-react";
import jsQR from "jsqr";
import api from "@/api";
import { OrderSearchOverlay } from "./OrderSearchOverlay";
import { MaintenanceFormData, Order, Account } from "./maintenance";

interface MaintenanceReportProps {
  onClose: () => void;
}

export const MaintenanceReport: React.FC<MaintenanceReportProps> = ({
  onClose,
}) => {
  const [showOrderSearch, setShowOrderSearch] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadingAccounts, setLoadingAccounts] = useState(false);

  // Transaction ID uniqueness check state
  const [txCheckStatus, setTxCheckStatus] = useState<{
    is_checking: boolean;
    is_unique: boolean | null;
  }>({ is_checking: false, is_unique: null });
  const debounceTimer = useRef<NodeJS.Timeout | null>(null);

  // QR scan state
  const [scanningQR, setScanningQR] = useState(false);
  const [scanError, setScanError] = useState<string | null>(null);

  const [formData, setFormData] = useState<MaintenanceFormData>({
    order: null,
    old_order_code: "",
    client_name: "",
    client_contact: "",
    reported_issue: "",
    image: null,
    under_warranty: false,
    paid_after_maintenance: false,
    payment_amount: "",
    invoice: false,
    invoice_image: null,
    method: "BANK",
    account: null,
    transaction_id: "",
    account_transaction_length: null,
    additional_image: null,
    confirmation_image: null,
    note: "",
  });

  // Calculate warranty status
  const calculateWarrantyStatus = (orderDate: string) => {
    const orderCreated = new Date(orderDate);
    const threeMonthsAgo = new Date();
    threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);
    return orderCreated >= threeMonthsAgo;
  };

  // Fetch accounts based on invoice status
  const fetchAccounts = async (isInvoice: boolean) => {
    setLoadingAccounts(true);
    try {
      const accountType = isInvoice ? "C" : "P";
      const response = await api.get<Account[]>(
        `/finance/account/?account_type=${accountType}&deleted=false`
      );
      setAccounts(response.data);

      // Auto-select first account if available
      if (response.data.length > 0 && !formData.account) {
        setFormData((prev) => ({ ...prev, account: response.data[0].id }));
      }
    } catch (err) {
      console.error("Error fetching accounts:", err);
    } finally {
      setLoadingAccounts(false);
    }
  };

  // Handle order selection
  const handleOrderSelect = (
    order: Order,
    clientInfo: { name: string; contact: string }
  ) => {
    setSelectedOrder(order);
    const isUnderWarranty = calculateWarrantyStatus(order.created_at);

    setFormData((prev) => ({
      ...prev,
      order: order.order_code,
      old_order_code: "",
      client_name: clientInfo.name,
      client_contact: clientInfo.contact,
      under_warranty: isUnderWarranty,
      // Default: if under warranty, paid after; if not, paid now
      paid_after_maintenance: isUnderWarranty,
    }));
  };

  // Debounced transaction ID uniqueness check
  const checkTransactionUniqueness = (
    transactionId: string,
    requiredLength: number | null
  ) => {
    if (debounceTimer.current) {
      clearTimeout(debounceTimer.current);
    }

    if (!transactionId || transactionId.trim() === "") {
      setTxCheckStatus({ is_checking: false, is_unique: null });
      return;
    }

    if (requiredLength && transactionId.length !== requiredLength) {
      setTxCheckStatus({ is_checking: false, is_unique: null });
      return;
    }

    setTxCheckStatus({ is_checking: true, is_unique: null });

    debounceTimer.current = setTimeout(async () => {
      try {
        const res = await api.post("/finance/payment/check_transaction_id/", {
          transaction_id: transactionId,
        });
        setTxCheckStatus({
          is_checking: false,
          is_unique: res.data.is_unique,
        });
      } catch (err) {
        console.error("Failed to check transaction ID uniqueness:", err);
        setTxCheckStatus({ is_checking: false, is_unique: null });
      }
    }, 500);
  };

  // QR scan from confirmation image
  const handleScanQR = async () => {
    const file = formData.confirmation_image;
    if (!file) return;

    setScanningQR(true);
    setScanError(null);

    try {
      const codeData = await new Promise<string | null>((resolve) => {
        const reader = new FileReader();
        reader.onload = (e) => {
          const img = new window.Image();
          img.onload = () => {
            const canvas = document.createElement("canvas");
            const ctx = canvas.getContext("2d");
            if (!ctx) {
              resolve(null);
              return;
            }

            const tryDecode = (w: number, h: number) => {
              canvas.width = w;
              canvas.height = h;
              ctx.drawImage(img, 0, 0, w, h);
              const imageData = ctx.getImageData(0, 0, w, h);
              try {
                return jsQR(
                  imageData.data,
                  imageData.width,
                  imageData.height,
                  { inversionAttempts: "attemptBoth" }
                );
              } catch {
                return null;
              }
            };

            let ratio = Math.min(1, 2500 / img.width, 2500 / img.height);
            let width1 = Math.round(img.width * ratio);
            let height1 = Math.round(img.height * ratio);
            let code = tryDecode(width1, height1);

            if (!code) {
              code = tryDecode(
                Math.round(width1 * 0.5),
                Math.round(height1 * 0.5)
              );
            }
            if (!code) {
              code = tryDecode(
                Math.round(width1 * 0.25),
                Math.round(height1 * 0.25)
              );
            }

            resolve(code ? code.data : null);
          };
          img.onerror = () => resolve(null);
          img.src = e.target?.result as string;
        };
        reader.onerror = () => resolve(null);
        reader.readAsDataURL(file);
      });

      if (codeData) {
        const trimmed = codeData.trim();
        setFormData((prev) => ({ ...prev, transaction_id: trimmed }));
        checkTransactionUniqueness(trimmed, formData.account_transaction_length);
      } else {
        setScanError("No QR code found in image");
        setTimeout(() => setScanError(null), 5000);
      }
    } catch {
      setScanError("Failed to scan image");
    } finally {
      setScanningQR(false);
    }
  };

  // Handle form input changes
  const handleInputChange = (field: keyof MaintenanceFormData, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }));

    // Fetch accounts when invoice status changes
    if (field === "invoice") {
      fetchAccounts(value);
    }

    // Set wallet based on payment method
    if (field === "method") {
      // Reset account, screenshot, transaction_id when method changes
      setFormData((prev) => ({
        ...prev,
        method: value,
        account: null,
        confirmation_image: null,
        transaction_id: "",
        account_transaction_length: null,
      }));
      setTxCheckStatus({ is_checking: false, is_unique: null });
    }

    // When account changes, update account_transaction_length
    if (field === "account") {
      const accountObj = accounts.find((a) => a.id === value);
      setFormData((prev) => ({
        ...prev,
        account: value,
        account_transaction_length:
          accountObj?.transaction_id_number_of_character || null,
      }));
      setTxCheckStatus({ is_checking: false, is_unique: null });
    }

    // When transaction_id changes, trigger uniqueness check
    if (field === "transaction_id") {
      setFormData((prev) => ({ ...prev, transaction_id: value }));
      if (formData.method === "BANK") {
        checkTransactionUniqueness(value, formData.account_transaction_length);
      }
    }
  };

  // Handle file uploads
  const handleFileUpload = (
    field:
      | "image"
      | "invoice_image"
      | "additional_image"
      | "confirmation_image",
    file: File | null
  ) => {
    setFormData((prev) => ({ ...prev, [field]: file }));
  };

  // Whether payment section should be shown
  const showPaymentSection = !formData.paid_after_maintenance;

  // Submit maintenance request
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      // Validate required fields
      if (!formData.order && !formData.old_order_code.trim()) {
        throw new Error(
          "Either an order or old order code is required"
        );
      }
      if (formData.old_order_code.trim() && isNaN(parseInt(formData.old_order_code))) {
        throw new Error("Old order code must be a valid integer");
      }
      if (!formData.client_name.trim()) {
        throw new Error("Client name is required");
      }
      if (!formData.reported_issue.trim()) {
        throw new Error("Reported issue is required");
      }

      // Payment validations only when paying now (not paid_after_maintenance)
      if (showPaymentSection) {
        if (!formData.payment_amount) {
          throw new Error("Payment amount is required when paying now");
        }
        if (formData.invoice && !formData.invoice_image) {
          throw new Error("Invoice image is required when invoice is selected");
        }
        if (formData.method !== "CASH" && !formData.account) {
          throw new Error("Account is required for non-cash payments");
        }
        if (formData.method !== "CASH" && !formData.confirmation_image) {
          throw new Error("Confirmation image is required for non-cash payments");
        }
        // Transaction ID validation for BANK
        if (formData.method === "BANK") {
          if (!formData.transaction_id.trim()) {
            throw new Error("Transaction ID is required for bank payments");
          }
          if (
            formData.account_transaction_length &&
            formData.transaction_id.length !== formData.account_transaction_length
          ) {
            throw new Error(
              `Transaction ID must be exactly ${formData.account_transaction_length} characters`
            );
          }
          if (txCheckStatus.is_unique === false) {
            throw new Error("Transaction ID is already used");
          }
        }
      }

      // Prepare form data for submission
      const submitData = new FormData();

      // Basic maintenance data
      if (formData.order) {
        submitData.append("order", formData.order.toString());
      }
      if (formData.old_order_code.trim()) {
        submitData.append("old_order_code", formData.old_order_code.trim());
      }
      submitData.append("client_name", formData.client_name);
      submitData.append("client_contact", formData.client_contact);
      submitData.append("reported_issue", formData.reported_issue);
      submitData.append("under_warranty", formData.under_warranty.toString());
      submitData.append(
        "paid_after_maintenance",
        formData.paid_after_maintenance.toString()
      );
      submitData.append("status", "NA"); // NOT ASSIGNED

      // Add maintenance image
      if (formData.image) {
        submitData.append("image", formData.image);
      }

      // Payment data only when paying now
      if (showPaymentSection) {
        submitData.append("payment_amount", formData.payment_amount);
        submitData.append("method", formData.method);
        submitData.append("wallet", formData.method === "CASH" ? "2" : "1");
        submitData.append("reason", "MAINTENANCE");
        submitData.append("invoice", formData.invoice.toString());

        // Add payment images
        if (formData.invoice && formData.invoice_image) {
          submitData.append("invoice_image", formData.invoice_image);
        }

        if (formData.account) {
          submitData.append("account", formData.account.toString());
        }

        if (formData.additional_image) {
          submitData.append("additional_image", formData.additional_image);
        }

        // Add confirmation image for non-cash payments
        if (formData.method !== "CASH" && formData.confirmation_image) {
          submitData.append("confirmation_image", formData.confirmation_image);
        }

        // Add transaction_id for BANK payments
        if (formData.method === "BANK" && formData.transaction_id) {
          submitData.append("transaction_id", formData.transaction_id);
        }

        if (formData.note) {
          submitData.append("note", formData.note);
        }
      }

      // Submit to API
      await api.post("/api/maintenance/", submitData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
      });

      // Success - close and reset
      onClose();
    } catch (err: any) {
      console.error("Error submitting maintenance request:", err);
      if (err.response?.data) {
        const errorData = err.response.data;
        if (typeof errorData === "object") {
          const errorMessages = Object.values(errorData).flat();
          setError(errorMessages.join(", "));
        } else {
          setError(errorData.toString());
        }
      } else {
        setError(err.message || "Failed to submit maintenance request");
      }
    } finally {
      setLoading(false);
    }
  };

  // Initialize accounts on component mount
  useEffect(() => {
    fetchAccounts(formData.invoice);
  }, []);

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white dark:bg-zinc-800 rounded-lg w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex justify-between items-center p-4 border-b border-gray-200 dark:border-zinc-700">
          <h2 className="text-lg font-semibold text-gray-900 dark:text-white">
            Maintenance Report
          </h2>
          <button
            onClick={onClose}
            className="text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-6">
          {error && (
            <div className="p-3 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg">
              <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
            </div>
          )}

          {/* Order Selection */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-2">
              Order *
            </label>
            {selectedOrder ? (
              <div className="p-3 bg-blue-50 dark:bg-blue-900/20 border border-blue-200 dark:border-blue-800 rounded-lg" style={{ borderRadius: 12 }}>
                <div className="flex justify-between items-center">
                  <div>
                    <p className="font-medium text-blue-900 dark:text-blue-100">
                      Order #{selectedOrder.order_code}
                    </p>
                    <p className="text-sm text-blue-700 dark:text-blue-300">
                      {selectedOrder.client_name} • {selectedOrder.order_status}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedOrder(null);
                      handleInputChange("order", null);
                    }}
                    className="text-red-500 hover:text-red-700"
                  >
                    <X size={16} />
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowOrderSearch(true)}
                className="w-full p-3 border-2 border-dashed border-gray-300 dark:border-zinc-600 rounded-lg hover:border-gray-400 dark:hover:border-zinc-500 transition-colors text-gray-500 dark:text-gray-400"
                style={{ borderRadius: 12, minHeight: 44 }}
              >
                <Package className="w-6 h-6 mx-auto mb-2" />
                <p>Select Order</p>
              </button>
            )}
          </div>

          {/* Old Order Code - shown only when no order is selected */}
          {!selectedOrder && (
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Old Order Code {!formData.order ? "*" : ""}
              </label>
              <p className="text-xs text-gray-500 dark:text-gray-400 mb-2">
                For orders before this system was implemented
              </p>
              <div className="relative">
                <Hash className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                <input
                  type="number"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  value={formData.old_order_code}
                  onChange={(e) =>
                    handleInputChange("old_order_code", e.target.value.replace(/[^0-9]/g, ""))
                  }
                  className="w-full pl-10 pr-4 py-2 border border-gray-200 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-800 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  style={{ height: 44, borderRadius: 8 }}
                  placeholder="Enter old order code"
                />
              </div>
            </div>
          )}

          {/* Client Information */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Client Name *
              </label>
              <div className="relative">
                <User className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                <input
                  type="text"
                  value={formData.client_name}
                  onChange={(e) =>
                    handleInputChange("client_name", e.target.value)
                  }
                  required
                  className="w-full pl-10 pr-4 py-2 border border-gray-200 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-800 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                Client Contact
              </label>
              <div className="relative">
                <Phone className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                <input
                  type="text"
                  value={formData.client_contact}
                  onChange={(e) =>
                    handleInputChange("client_contact", e.target.value)
                  }
                  className="w-full pl-10 pr-4 py-2 border border-gray-200 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-800 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                />
              </div>
            </div>
          </div>

          {/* Reported Issue */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Reported Issue *
            </label>
            <div className="relative">
              <FileText className="absolute left-3 top-3 text-gray-400 w-4 h-4" />
              <textarea
                value={formData.reported_issue}
                onChange={(e) =>
                  handleInputChange("reported_issue", e.target.value)
                }
                required
                rows={4}
                className="w-full pl-10 pr-4 py-2 border border-gray-200 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-800 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                placeholder="Describe the maintenance issue..."
              />
            </div>
          </div>

          {/* Issue Image */}
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Issue Image (Optional)
            </label>
            <div className="relative">
              <Image className="absolute left-3 top-3 text-gray-400 w-4 h-4" />
              <input
                type="file"
                accept="image/*"
                onChange={(e) =>
                  handleFileUpload("image", e.target.files?.[0] || null)
                }
                className="w-full pl-10 pr-4 py-2 border border-gray-200 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-800 text-gray-900 dark:text-white file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
              />
            </div>
          </div>

          {/* Warranty Status */}
          <div className="p-4 bg-gray-50 dark:bg-zinc-800 rounded-lg border border-gray-200 dark:border-zinc-700">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <Shield className="w-5 h-5 text-blue-500" />
                <div>
                  <div className="font-medium text-gray-900 dark:text-white">
                    Warranty Status
                  </div>
                  <div className="text-sm text-gray-500 dark:text-gray-400">
                    {selectedOrder && (
                      <>
                        Order created:{" "}
                        {new Date(
                          selectedOrder.created_at
                        ).toLocaleDateString()}{" "}
                        •
                        {calculateWarrantyStatus(selectedOrder.created_at)
                          ? " Under Warranty"
                          : " Out of Warranty"}
                      </>
                    )}
                  </div>
                </div>
              </div>
              <label className="inline-flex items-center">
                <input
                  type="checkbox"
                  checked={formData.under_warranty}
                  onChange={(e) =>
                    handleInputChange("under_warranty", e.target.checked)
                  }
                  className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                />
                <span className="ml-2 text-sm text-gray-700 dark:text-gray-300">
                  Under Warranty
                </span>
              </label>
            </div>
          </div>

          {/* Payment Timing Toggle */}
          <div className="p-4 bg-amber-50 dark:bg-amber-900/20 rounded-lg border border-amber-200 dark:border-amber-800">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-3">
                <CreditCard className="w-5 h-5 text-amber-600" />
                <div>
                  <div className="font-medium text-gray-900 dark:text-white">
                    Payment Timing
                  </div>
                  <div className="text-sm text-gray-500 dark:text-gray-400">
                    {formData.paid_after_maintenance
                      ? "Payment will be collected after maintenance is done"
                      : "Payment is being made now"}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    handleInputChange("paid_after_maintenance", false)
                  }
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${!formData.paid_after_maintenance
                      ? "bg-green-600 text-white"
                      : "bg-gray-200 dark:bg-zinc-700 text-gray-600 dark:text-gray-400"
                    }`}
                >
                  Paid Now
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleInputChange("paid_after_maintenance", true)
                  }
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${formData.paid_after_maintenance
                      ? "bg-amber-600 text-white"
                      : "bg-gray-200 dark:bg-zinc-700 text-gray-600 dark:text-gray-400"
                    }`}
                >
                  Paid After Maintenance
                </button>
              </div>
            </div>
          </div>

          {/* Payment Section - Only show when paying now */}
          {showPaymentSection && (
            <div className="space-y-4 p-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg border border-blue-200 dark:border-blue-800">
              <h3 className="font-medium text-blue-900 dark:text-blue-100 flex items-center space-x-2">
                <CreditCard className="w-5 h-5" />
                <span>Payment Information</span>
              </h3>

              {/* Payment Amount */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Payment Amount *
                </label>
                <input
                  type="number"
                  step="any"
                  min="0.001"
                  value={formData.payment_amount}
                  onChange={(e) =>
                    handleInputChange("payment_amount", e.target.value)
                  }
                  required
                  className="w-full px-3 py-2 border border-gray-200 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-800 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  placeholder="0.000"
                />
              </div>

              {/* Invoice Checkbox */}
              <div>
                <label className="inline-flex items-center">
                  <input
                    type="checkbox"
                    checked={formData.invoice}
                    onChange={(e) =>
                      handleInputChange("invoice", e.target.checked)
                    }
                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span className="ml-2 text-sm text-gray-700 dark:text-gray-300">
                    With Invoice
                  </span>
                </label>
              </div>

              {/* Invoice Image - Only show if invoice is checked */}
              {formData.invoice && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Invoice Image *
                  </label>
                  <div className="relative">
                    <Upload className="absolute left-3 top-3 text-gray-400 w-4 h-4" />
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) =>
                        handleFileUpload(
                          "invoice_image",
                          e.target.files?.[0] || null
                        )
                      }
                      required
                      className="w-full pl-10 pr-4 py-2 border border-gray-200 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-800 text-gray-900 dark:text-white file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                    />
                  </div>
                </div>
              )}

              {/* Payment Method */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Payment Method *
                </label>
                <select
                  value={formData.method}
                  onChange={(e) => handleInputChange("method", e.target.value)}
                  required
                  className="w-full px-3 py-2 border border-gray-200 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                >
                  <option value="BANK">Bank Transfer</option>
                  <option value="CASH">Cash</option>
                  <option value="CHECK">Check</option>
                </select>
              </div>

              {/* Account Selection - Only show for non-cash payments */}
              {formData.method !== "CASH" && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Account *
                  </label>
                  <select
                    value={formData.account || ""}
                    onChange={(e) =>
                      handleInputChange("account", e.target.value ? parseInt(e.target.value) : null)
                    }
                    required
                    disabled={loadingAccounts}
                    className="w-full px-3 py-2 border border-gray-200 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent disabled:opacity-50"
                  >
                    <option value="">Select Account</option>
                    {accounts.map((account) => (
                      <option key={account.id} value={account.id}>
                        {account.bank} - {account.account_number} ({account.account_name})
                      </option>
                    ))}
                  </select>
                  {loadingAccounts && (
                    <Loader2 className="w-4 h-4 animate-spin text-blue-500 mt-2" />
                  )}
                </div>
              )}

              {/* Transaction ID - Only for BANK */}
              {formData.method === "BANK" && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Transaction ID *{" "}
                    {formData.account_transaction_length
                      ? `(${formData.account_transaction_length} characters)`
                      : ""}
                  </label>
                  <input
                    type="text"
                    value={formData.transaction_id}
                    onChange={(e) =>
                      handleInputChange("transaction_id", e.target.value)
                    }
                    className={`w-full px-3 py-2 border rounded-lg bg-white dark:bg-zinc-800 text-gray-900 dark:text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${(formData.account_transaction_length &&
                        formData.transaction_id.length > 0 &&
                        formData.transaction_id.length !==
                        formData.account_transaction_length) ||
                        txCheckStatus.is_unique === false
                        ? "border-red-500"
                        : txCheckStatus.is_unique === true
                          ? "border-green-500"
                          : "border-gray-200 dark:border-zinc-700"
                      }`}
                    placeholder="Enter transaction ID"
                    required
                  />
                  {/* Length validation warning */}
                  {formData.account_transaction_length &&
                    formData.transaction_id.length > 0 &&
                    formData.transaction_id.length !==
                    formData.account_transaction_length && (
                      <p className="text-xs text-red-500 mt-1">
                        Must be exactly {formData.account_transaction_length}{" "}
                        characters.
                      </p>
                    )}
                  {/* Uniqueness feedback */}
                  {((formData.account_transaction_length === null) ||
                    (formData.account_transaction_length !== null &&
                      formData.transaction_id.length ===
                      formData.account_transaction_length)) &&
                    formData.transaction_id.length > 0 && (
                      <div className="mt-1 text-xs">
                        {txCheckStatus.is_checking && (
                          <span className="text-gray-500">
                            Checking uniqueness...
                          </span>
                        )}
                        {!txCheckStatus.is_checking &&
                          txCheckStatus.is_unique === true && (
                            <span className="text-green-500">✅ Unique</span>
                          )}
                        {!txCheckStatus.is_checking &&
                          txCheckStatus.is_unique === false && (
                            <span className="text-red-500">
                              ❌ This Transaction ID is already used
                            </span>
                          )}
                      </div>
                    )}
                </div>
              )}

              {/* Confirmation Image - Required for non-cash payments */}
              {formData.method !== "CASH" && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Confirmation Image *
                  </label>
                  <div className="relative">
                    <Upload className="absolute left-3 top-3 text-gray-400 w-4 h-4" />
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) =>
                        handleFileUpload(
                          "confirmation_image",
                          e.target.files?.[0] || null
                        )
                      }
                      required
                      className="w-full pl-10 pr-4 py-2 border border-gray-200 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-800 text-gray-900 dark:text-white file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                    />
                  </div>
                  {/* Scan QR button — shown after upload for BANK */}
                  {formData.method === "BANK" && formData.confirmation_image && (
                    <div className="flex items-center gap-2 mt-2">
                      <button
                        type="button"
                        onClick={handleScanQR}
                        disabled={scanningQR}
                        className="flex items-center gap-1.5 text-blue-600 hover:text-blue-800 text-xs disabled:opacity-50"
                      >
                        {scanningQR ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Scan className="w-3.5 h-3.5" />
                        )}
                        Scan QR from Screenshot
                      </button>
                      {scanError && (
                        <span className="text-xs text-red-500 flex items-center gap-1">
                          <AlertCircle className="w-3.5 h-3.5" />
                          {scanError}
                        </span>
                      )}
                    </div>
                  )}
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                    Upload payment confirmation screenshot or photo
                  </p>
                </div>
              )}

              {/* Additional Image */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Additional Payment Image (Optional)
                </label>
                <div className="relative">
                  <Image className="absolute left-3 top-3 text-gray-400 w-4 h-4" />
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) =>
                      handleFileUpload(
                        "additional_image",
                        e.target.files?.[0] || null
                      )
                    }
                    className="w-full pl-10 pr-4 py-2 border border-gray-200 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-800 text-gray-900 dark:text-white file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
                  />
                </div>
              </div>

              {/* Note */}
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Note (Optional)
                </label>
                <textarea
                  value={formData.note}
                  onChange={(e) => handleInputChange("note", e.target.value)}
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-200 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-800 text-gray-900 dark:text-white placeholder-gray-500 dark:placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent resize-none"
                  placeholder="Additional notes..."
                />
              </div>
            </div>
          )}

          {/* Form Actions */}
          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="flex-1 px-4 py-2 border border-gray-300 dark:border-zinc-600 text-gray-700 dark:text-gray-300 rounded-lg hover:bg-gray-50 dark:hover:bg-zinc-800 transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex-1 px-4 py-2 bg-blue-500 hover:bg-blue-600 text-white rounded-lg transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Submitting...
                </>
              ) : (
                "Submit Report"
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Order Search Overlay */}
      <OrderSearchOverlay
        isOpen={showOrderSearch}
        onClose={() => setShowOrderSearch(false)}
        onSelect={handleOrderSelect}
      />
    </div>
  );
};

export default MaintenanceReport;
