import { useEffect, useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import {
	ShieldCheck,
	Lock,
	CheckCircle2,
	Truck,
	ArrowRight,
	ArrowLeft,
	Sparkles,
	Tag,
	AlertCircle,
} from "lucide-react";
import { useCart } from "../../context/useCart";
import { useAuth } from "../../context/useAuth";
import { formatCurrency } from "../../utils/formatCurrency";

export default function CheckoutPage() {
	const {
		cartItems,
		loading,
		subtotal,
		total,
		taxAmount,
		currencyCode,
		discountCodes,
		cartError,
		isUpdating,
		updateBuyerIdentity,
		updateCartAttributes,
		updateDeliveryAddress,
		getCheckoutUrl,
		applyDiscountCode,
	} = useCart();
	const { user, isAuthenticated } = useAuth();
	const navigate = useNavigate();
	const location = useLocation();

	const [formData, setFormData] = useState({
		firstName: user?.firstName || user?.name?.split(" ")[0] || "",
		lastName: user?.lastName || user?.name?.split(" ").slice(1).join(" ") || "",
		email: user?.email || "",
		phone: user?.phone?.replace(/\D/g, "").slice(-10) || "",
		address: user?.shippingAddress?.addressLine1 || "",
		apartment: user?.shippingAddress?.addressLine2 || "",
		city: user?.shippingAddress?.city || "",
		state: user?.shippingAddress?.state || "",
		pinCode: user?.shippingAddress?.pinCode || "",
		country: user?.shippingAddress?.country || "India",
	});
	const [formErrors, setFormErrors] = useState({});
	const [orderError, setOrderError] = useState("");
	const [isProcessing, setIsProcessing] = useState(false);
	const [promoInput, setPromoInput] = useState("");
	const [promoError, setPromoError] = useState("");
	const [orderNote] = useState(location.state?.orderNote || "");
	const activeDiscount = discountCodes.find((discount) => discount.applicable);

	useEffect(() => {
		if (!loading && !cartItems.length && !isUpdating) navigate("/cart");
	}, [cartItems.length, isUpdating, loading, navigate]);

	useEffect(() => {
		if (!user) return;
		setFormData((previous) => ({
			...previous,
			firstName: previous.firstName || user.firstName || user.name?.split(" ")[0] || "",
			lastName:
				previous.lastName ||
				user.lastName ||
				user.name?.split(" ").slice(1).join(" ") ||
				"",
			email: previous.email || user.email || "",
			phone: previous.phone || user.phone?.replace(/\D/g, "").slice(-10) || "",
			address: previous.address || user.shippingAddress?.addressLine1 || "",
			apartment: previous.apartment || user.shippingAddress?.addressLine2 || "",
			city: previous.city || user.shippingAddress?.city || "",
			state: previous.state || user.shippingAddress?.state || "",
			pinCode: previous.pinCode || user.shippingAddress?.pinCode || "",
		}));
	}, [user]);

	const handleInputChange = (event) => {
		const { name, value } = event.target;
		let nextValue = value;
		if (name === "phone") nextValue = value.replace(/\D/g, "").slice(0, 10);
		if (name === "pinCode") nextValue = value.replace(/\D/g, "").slice(0, 6);
		if (name === "email") nextValue = value.trim();
		setFormData((previous) => ({ ...previous, [name]: nextValue }));
		if (formErrors[name]) {
			setFormErrors((previous) => ({ ...previous, [name]: "" }));
		}
	};

	const validateForm = () => {
		const errors = {};
		if (!formData.firstName.trim()) errors.firstName = "First name is required";
		if (!formData.lastName.trim()) errors.lastName = "Last name is required";
		if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(formData.email.trim())) {
			errors.email = "Please enter a valid email address";
		}
		if (formData.phone.length !== 10) errors.phone = "Phone number must be exactly 10 digits";
		if (!formData.address.trim()) errors.address = "Street address is required";
		if (!formData.city.trim()) errors.city = "City is required";
		if (!formData.state.trim()) errors.state = "State is required";
		if (formData.pinCode.length !== 6) errors.pinCode = "PIN code must be exactly 6 digits";
		setFormErrors(errors);
		return Object.keys(errors).length === 0;
	};

	const handleApplyPromo = async (event) => {
		event.preventDefault();
		setPromoError("");
		const code = promoInput.trim().toUpperCase();
		if (!code) return;
		const updatedCart = await applyDiscountCode(code);
		if (!updatedCart) {
			setPromoError("Shopify could not apply this code to your current cart.");
		}
	};

	const handleRemovePromo = async () => {
		setPromoError("");
		await applyDiscountCode("");
		setPromoInput("");
	};

	const handleProceedToCheckout = async (event) => {
		event.preventDefault();
		setOrderError("");
		if (!validateForm()) {
			window.scrollTo({ top: 100, behavior: "smooth" });
			return;
		}

		setIsProcessing(true);
		try {
			const phone = `+91${formData.phone}`;
			const identityUpdated = await updateBuyerIdentity({
				email: formData.email.trim().toLowerCase(),
				phone,
				countryCode: "IN",
			});
			if (!identityUpdated) {
				throw new Error("Shopify could not save the checkout contact and delivery details.");
			}

			const addressUpdated = await updateDeliveryAddress({
				firstName: formData.firstName.trim(),
				lastName: formData.lastName.trim(),
				address1: formData.address.trim(),
				address2: formData.apartment.trim() || undefined,
				city: formData.city.trim(),
				provinceCode: formData.state.trim(),
				zip: formData.pinCode,
				countryCode: "IN",
				phone,
			});
			if (!addressUpdated) {
				throw new Error("Shopify could not save the delivery address.");
			}

			if (orderNote.trim()) {
				const noteUpdated = await updateCartAttributes([
					{ key: "Order instructions", value: orderNote.trim() },
				]);
				if (!noteUpdated) {
					throw new Error("Shopify could not save your order instructions.");
				}
			}

			const checkoutUrl = await getCheckoutUrl();
			window.location.assign(checkoutUrl);
		} catch (error) {
			setOrderError(error.message || "Unable to open Shopify checkout. Please try again.");
		} finally {
			setIsProcessing(false);
		}
	};

	if (loading || !cartItems.length) return null;

	return (
		<div className="min-h-screen bg-[#fafafa] pb-24 pt-6">
			<div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
				<div className="flex items-center justify-between border-b border-ink/10 pb-4 mb-8">
					<Link to="/cart" className="flex items-center gap-2 text-xs font-semibold text-ink/70 hover:text-ink">
						<ArrowLeft className="h-4 w-4" />
						<span>Return to Cart</span>
					</Link>
					<div className="flex items-center gap-1.5 text-xs text-emerald-700 font-medium bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
						<ShieldCheck className="h-4 w-4" />
						<span>Shopify Secure Checkout</span>
					</div>
				</div>

				<div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14">
					<div className="lg:col-span-7 space-y-8">
						<form onSubmit={handleProceedToCheckout} className="space-y-8">
							<section className="rounded-3xl border border-ink/10 bg-white p-6 sm:p-8 shadow-xs">
								<div className="flex items-center justify-between mb-6 pb-4 border-b border-ink/10">
									<div className="flex items-center gap-3">
										<div className="flex h-7 w-7 items-center justify-center rounded-full bg-ink text-white text-xs font-bold">1</div>
										<h2 className="text-base sm:text-lg font-bold text-ink">Customer Contact</h2>
									</div>
									{isAuthenticated ? (
										<span className="text-[11px] font-medium text-ink/70 bg-ink/5 px-2.5 py-0.5 rounded-full">
											Signed in as {user?.email}
										</span>
									) : (
										<div className="flex flex-wrap items-center gap-2 sm:gap-3">
											<span className="inline-flex items-center text-[11px] font-medium text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">Guest Checkout</span>
											<Link to="/login" state={{ from: "/checkout" }} className="text-xs font-semibold text-brand hover:underline">
												Already have an account? Sign in
											</Link>
										</div>
									)}
								</div>

								<div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
									<div>
										<label className="block text-xs font-semibold uppercase tracking-wider text-ink/80 mb-1">Email Address *</label>
										<input type="email" name="email" required value={formData.email} onChange={handleInputChange} placeholder="Enter email address" className={`w-full rounded-xl border p-3 text-xs text-ink placeholder:text-ink/40 focus:outline-none ${formErrors.email ? "border-red-500 bg-red-50/50" : "border-ink/20 focus:border-brand"}`} />
										{formErrors.email && <p className="mt-1 text-[11px] text-red-500">{formErrors.email}</p>}
									</div>
									<div>
										<label className="block text-xs font-semibold uppercase tracking-wider text-ink/80 mb-1">Phone Number *</label>
										<input type="tel" inputMode="numeric" pattern="[0-9]{10}" maxLength={10} name="phone" required value={formData.phone} onChange={handleInputChange} placeholder="Enter 10-digit mobile number" className={`w-full rounded-xl border p-3 text-xs text-ink placeholder:text-ink/40 focus:outline-none ${formErrors.phone ? "border-red-500 bg-red-50/50" : "border-ink/20 focus:border-brand"}`} />
										{formErrors.phone && <p className="mt-1 text-[11px] text-red-500">{formErrors.phone}</p>}
									</div>
								</div>
							</section>

							<section className="rounded-3xl border border-ink/10 bg-white p-6 sm:p-8 shadow-xs">
								<div className="flex items-center gap-3 mb-6 pb-4 border-b border-ink/10">
									<div className="flex h-7 w-7 items-center justify-center rounded-full bg-ink text-white text-xs font-bold">2</div>
									<h2 className="text-base sm:text-lg font-bold text-ink">Shipping Address</h2>
								</div>
								<div className="space-y-4">
									<div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
										{[
											["firstName", "First Name *", "Enter first name"],
											["lastName", "Last Name *", "Enter last name"],
										].map(([name, label, placeholder]) => (
											<div key={name}>
												<label className="block text-xs font-semibold uppercase tracking-wider text-ink/80 mb-1">{label}</label>
												<input type="text" name={name} required value={formData[name]} onChange={handleInputChange} placeholder={placeholder} className={`w-full rounded-xl border p-3 text-xs text-ink placeholder:text-ink/40 focus:outline-none ${formErrors[name] ? "border-red-500 bg-red-50/50" : "border-ink/20 focus:border-brand"}`} />
												{formErrors[name] && <p className="mt-1 text-[11px] text-red-500">{formErrors[name]}</p>}
											</div>
										))}
									</div>
									<div>
										<label className="block text-xs font-semibold uppercase tracking-wider text-ink/80 mb-1">Street Address *</label>
										<input type="text" name="address" required value={formData.address} onChange={handleInputChange} placeholder="Enter house no., street name, area" className={`w-full rounded-xl border p-3 text-xs text-ink placeholder:text-ink/40 focus:outline-none ${formErrors.address ? "border-red-500 bg-red-50/50" : "border-ink/20 focus:border-brand"}`} />
										{formErrors.address && <p className="mt-1 text-[11px] text-red-500">{formErrors.address}</p>}
									</div>
									<div>
										<label className="block text-xs font-semibold uppercase tracking-wider text-ink/80 mb-1">Apartment, suite, etc. (Optional)</label>
										<input type="text" name="apartment" value={formData.apartment} onChange={handleInputChange} placeholder="Apartment, suite, unit, building" className="w-full rounded-xl border border-ink/20 p-3 text-xs text-ink placeholder:text-ink/40 focus:border-brand focus:outline-none" />
									</div>
									<div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
										{[
											["city", "City *", "Enter city"],
											["state", "State *", "Enter state"],
											["pinCode", "PIN / Postal Code *", "Enter 6-digit PIN"],
										].map(([name, label, placeholder]) => (
											<div key={name}>
												<label className="block text-xs font-semibold uppercase tracking-wider text-ink/80 mb-1">{label}</label>
												<input type="text" name={name} required value={formData[name]} onChange={handleInputChange} placeholder={placeholder} className={`w-full rounded-xl border p-3 text-xs text-ink placeholder:text-ink/40 focus:outline-none ${formErrors[name] ? "border-red-500 bg-red-50/50" : "border-ink/20 focus:border-brand"}`} />
												{formErrors[name] && <p className="mt-1 text-[11px] text-red-500">{formErrors[name]}</p>}
											</div>
										))}
									</div>
								</div>
							</section>

							<section className="rounded-3xl border border-ink/10 bg-white p-6 sm:p-8 shadow-xs">
								<div className="flex items-center gap-3 mb-4 pb-4 border-b border-ink/10">
									<div className="flex h-7 w-7 items-center justify-center rounded-full bg-ink text-white text-xs font-bold">3</div>
									<h2 className="text-base sm:text-lg font-bold text-ink">Delivery Options</h2>
								</div>
								<div className="flex items-start gap-3 rounded-2xl border border-brand bg-brand/5 p-4">
									<Truck className="mt-0.5 h-5 w-5 shrink-0 text-brand" />
									<div>
										<p className="text-xs font-bold text-ink">Available shipping methods</p>
										<p className="mt-1 text-[11px] text-ink/60">
											Shopify will show delivery speeds and charges for this address at checkout.
										</p>
									</div>
								</div>
							</section>

							<section className="rounded-3xl border border-ink/10 bg-white p-6 sm:p-8 shadow-xs">
								<div className="flex items-center justify-between mb-4 pb-4 border-b border-ink/10">
									<div className="flex items-center gap-3">
										<div className="flex h-7 w-7 items-center justify-center rounded-full bg-ink text-white text-xs font-bold">4</div>
										<div>
											<h2 className="text-base sm:text-lg font-bold text-ink">Payment Method</h2>
											<p className="text-xs text-ink/50">Choose an available payment option in Shopify checkout.</p>
										</div>
									</div>
									<div className="flex items-center gap-1 text-[11px] text-ink/40">
										<Lock className="h-3 w-3" />
										<span>SSL Secure</span>
									</div>
								</div>
								<div className="rounded-2xl border border-ink/15 bg-ink/[0.02] p-4 text-xs text-ink/70">
									<div className="flex items-center gap-2 font-semibold text-ink">
										<CheckCircle2 className="h-4 w-4 text-brand" />
										<span>Secure payment hosted by Shopify</span>
									</div>
									<p className="mt-1 pl-6 text-[11px] leading-relaxed text-ink/60">
										Shopify will display the payment methods configured for this store and order.
									</p>
								</div>
							</section>

							{(orderError || cartError) && (
								<div role="alert" className="rounded-2xl bg-red-50 border border-red-200 p-4 text-xs text-red-700 flex items-start gap-2.5">
									<AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-600" />
									<p className="font-semibold">{orderError || cartError}</p>
								</div>
							)}

							<button type="submit" disabled={isProcessing || isUpdating} className="w-full flex items-center justify-center gap-2 rounded-2xl bg-ink py-4 px-6 text-xs font-bold uppercase tracking-widest text-white shadow-xl transition-all hover:bg-brand hover:shadow-2xl disabled:opacity-60 cursor-pointer">
								{isProcessing ? <span>Opening Shopify Checkout...</span> : <span>Continue to Secure Shopify Checkout • {formatCurrency(total, currencyCode)}</span>}
								<ArrowRight className="h-4 w-4" />
							</button>
						</form>
					</div>

					<div className="lg:col-span-5">
						<div className="sticky top-24 rounded-3xl border border-ink/10 bg-white p-6 sm:p-7 shadow-lg">
							<h3 className="text-base font-bold text-ink border-b border-ink/10 pb-4">
								In Your Cart ({cartItems.reduce((sum, item) => sum + item.quantity, 0)})
							</h3>
							<div className="divide-y divide-ink/10 max-h-72 overflow-y-auto py-2">
								{cartItems.map(({ lineId, product, quantity }) => (
									<div key={lineId} className="py-3 flex items-center gap-3">
										<div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-ink/10 bg-ink/5">
											<img src={product.imageUrl} alt={product.name} className="h-full w-full object-cover" />
											<span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-brand text-[10px] font-bold text-white shadow-xs">{quantity}</span>
										</div>
										<div className="flex-1 min-w-0">
											<h4 className="text-xs font-bold text-ink truncate">{product.name}</h4>
											<p className="text-[11px] text-ink/50 truncate">{product.volume || product.dosage || product.form}</p>
										</div>
										<span className="text-xs font-bold text-ink">{formatCurrency(product.price * quantity, product.currencyCode)}</span>
									</div>
								))}
							</div>

							<div className="border-t border-ink/10 pt-4 mt-2">
								<form onSubmit={handleApplyPromo} className="flex gap-2">
									<div className="relative flex-1">
										<Tag className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-ink/40" />
										<input type="text" value={promoInput} onChange={(event) => setPromoInput(event.target.value)} placeholder="Voucher code" className="w-full rounded-xl border border-ink/20 py-2 pl-9 pr-3 text-xs uppercase placeholder:normal-case placeholder:text-ink/40 focus:border-brand focus:outline-none" />
									</div>
									<button type="submit" disabled={isUpdating} className="rounded-xl border border-ink bg-ink px-3 py-2 text-xs font-semibold text-white hover:bg-brand hover:border-brand transition-colors disabled:opacity-60 cursor-pointer">Apply</button>
								</form>
								{activeDiscount && (
									<div className="mt-2 flex items-center justify-between rounded-lg bg-emerald-50 px-3 py-1.5 text-xs text-emerald-800">
										<span className="flex items-center gap-1"><CheckCircle2 className="h-3 w-3 text-emerald-600" />{activeDiscount.code}</span>
										<button type="button" onClick={handleRemovePromo} disabled={isUpdating} className="text-[11px] font-semibold text-emerald-700 hover:underline">Remove</button>
									</div>
								)}
								{promoError && <p className="mt-1 text-[11px] text-red-600">{promoError}</p>}
							</div>

							<div className="space-y-2.5 py-4 text-xs border-t border-ink/10 mt-4">
								<div className="flex justify-between text-ink/70">
									<span>Subtotal</span>
									<span className="font-semibold text-ink">{formatCurrency(subtotal, currencyCode)}</span>
								</div>
								{activeDiscount && (
									<div className="flex justify-between text-emerald-700 font-medium">
										<span>Discount ({activeDiscount.code})</span>
										<span>Applied by Shopify</span>
									</div>
								)}
								<div className="flex justify-between text-ink/70">
									<span>Shipping</span><span>Calculated at checkout</span>
								</div>
								<div className="flex justify-between text-ink/70">
									<span>Tax</span><span>{taxAmount > 0 ? formatCurrency(taxAmount, currencyCode) : "Calculated at checkout"}</span>
								</div>
							</div>
							<div className="pt-3 border-t border-ink/10 flex items-baseline justify-between">
								<span className="text-sm font-bold text-ink">Shopify Cart Total</span>
								<span className="text-2xl font-extrabold text-ink">{formatCurrency(total, currencyCode)}</span>
							</div>
							<div className="mt-4 rounded-xl border border-ink/10 bg-ink/[0.02] p-3 text-xs text-ink/70">
								<span className="text-[11px] font-semibold uppercase tracking-wider text-ink/50 block">Payment and delivery</span>
								<p className="mt-1 font-semibold text-ink">Selected securely at Shopify checkout</p>
							</div>
							<div className="mt-5 space-y-2 text-[11px] text-ink/60 border-t border-ink/10 pt-4">
								<div className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-brand shrink-0" /><span>100% Authentic Vedic Ingredients</span></div>
								<div className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-brand shrink-0" /><span>Order totals and discounts confirmed by Shopify</span></div>
							</div>
						</div>
					</div>
				</div>
			</div>
		</div>
	);
}
