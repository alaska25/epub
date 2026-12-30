import { useEffect, useRef, useState } from "react";
import api from "../api/axios.js";

// "Pay with Pi" for the cart. Pi payments only work inside the Pi Browser, so
// elsewhere this shows a short note instead of a working button. It renders
// nothing at all when Pi payments are switched off on the server.
//
// Props:
//   bookIds, templateIds   what is being bought (same lists the PayPal checkout sends)
//   totalUsd               the cart total in US dollars (only used to show an approximate Pi price)
//   onPaid(orderId, ids)   called once the payment is complete, with the ids that were bought.
//                          Clear those items from the cart and go to /checkout/success?order=<orderId>.
const SDK_URL = "https://sdk.minepi.com/pi-sdk.js";

let sdkPromise = null;
let sdkReady = false;

function loadPi(sandbox) {
  if (!sdkPromise) {
    sdkPromise = new Promise((resolve, reject) => {
      if (window.Pi) return resolve(window.Pi);
      const script = document.createElement("script");
      script.src = SDK_URL;
      script.async = true;
      script.onload = () => resolve(window.Pi);
      script.onerror = () => {
        sdkPromise = null;
        reject(new Error("Could not load Pi. Please open this page in the Pi Browser."));
      };
      document.head.appendChild(script);
    });
  }
  return sdkPromise.then((Pi) => {
    if (!sdkReady) {
      Pi.init({ version: "2.0", sandbox });
      sdkReady = true;
    }
    return Pi;
  });
}

const messageOf = (err, fallback) => err?.response?.data?.message || err?.message || fallback;

// Pi calls this at sign-in if an earlier payment was left unfinished.
function handleIncompletePayment(payment) {
  const paymentId = payment?.identifier;
  const txid = payment?.transaction?.txid;
  if (!paymentId) return;
  if (txid) {
    // The buyer already paid: finish it so they get what they paid for.
    return api.post("/pi/complete", { paymentId, txid }, { silent: true }).catch(() => {});
  }
  return api.post("/pi/cancel", { paymentId, orderId: payment?.metadata?.orderId }, { silent: true }).catch(() => {});
}

export default function PiPayButton({ bookIds = [], templateIds = [], totalUsd = 0, onPaid, className = "" }) {
  const [config, setConfig] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const paidRef = useRef(false);
  const inPiBrowser = typeof navigator !== "undefined" && /PiBrowser/i.test(navigator.userAgent);

  useEffect(() => {
    let ignore = false;
    api
      .get("/pi/config", { silent: true })
      .then(({ data }) => {
        if (!ignore) setConfig(data);
      })
      .catch(() => {
        if (!ignore) setConfig({ enabled: false });
      });
    return () => {
      ignore = true;
    };
  }, []);

  if (!config?.enabled) return null;

  const approxPi = totalUsd > 0 ? Math.round((totalUsd / config.usdPerPi) * 100) / 100 : null;
  const empty = bookIds.length + templateIds.length === 0;

  const fail = (message) => {
    setError(message);
    setBusy(false);
  };

  const handlePay = async () => {
    setError("");
    setBusy(true);
    paidRef.current = false;
    let orderId = null;
    // Remember exactly what was sent, even if the ticks in the cart change meanwhile.
    const boughtIds = [...bookIds, ...templateIds];
    try {
      const Pi = await loadPi(config.sandbox);
      await Pi.authenticate(["payments"], handleIncompletePayment);

      const { data } = await api.post("/pi/create-order", { bookIds, templateIds }, { silent: true });
      orderId = data.orderId;

      Pi.createPayment(
        { amount: data.piAmount, memo: data.memo, metadata: { orderId } },
        {
          // Pi asks us to approve; our server checks the order and amount first.
          onReadyForServerApproval: (paymentId) => {
            api.post("/pi/approve", { paymentId }, { silent: true }).catch((err) => fail(messageOf(err, "Could not start the Pi payment.")));
          },
          // The buyer paid; our server confirms with Pi, then grants the items.
          onReadyForServerCompletion: (paymentId, txid) => {
            api
              .post("/pi/complete", { paymentId, txid }, { silent: true })
              .then(() => {
                paidRef.current = true;
                setBusy(false);
                onPaid?.(orderId, boughtIds);
              })
              .catch((err) => fail(messageOf(err, "We could not confirm your payment. Please contact support.")));
          },
          onCancel: (paymentId) => {
            api.post("/pi/cancel", { paymentId, orderId }, { silent: true }).catch(() => {});
            setBusy(false);
          },
          onError: (err) => fail(err?.message || "The Pi payment failed. Please try again."),
        }
      );
    } catch (err) {
      fail(messageOf(err, "Could not start the Pi payment."));
    }
  };

  return (
    <div className={className}>
      <button
        type="button"
        onClick={handlePay}
        disabled={busy || empty || !inPiBrowser}
        className="flex h-12 w-full items-center justify-center gap-2 rounded-full border border-gold-500/60 px-6 text-sm font-semibold text-gold-400 transition-colors hover:bg-gold-500/10 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold-400"
      >
        <span aria-hidden="true" className="font-serif text-xl leading-none">π</span>
        {busy ? "Waiting for Pi…" : "Pay with Pi"}
        {approxPi !== null && !busy && <span className="font-normal text-ivory/60">≈ {approxPi} Pi</span>}
      </button>

      {!inPiBrowser && (
        <p className="mt-2 text-center text-xs text-ivory/60">Open adyoolau.com in the Pi Browser to pay with Pi.</p>
      )}
      {config.sandbox && inPiBrowser && (
        <p className="mt-2 text-center text-xs text-ivory/60">Test mode: no real Pi is used.</p>
      )}
      {error && (
        <p role="alert" className="mt-2 text-center text-sm text-red-400">
          {error}
        </p>
      )}
    </div>
  );
}