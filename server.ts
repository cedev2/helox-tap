/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI } from '@google/genai';
import { 
  Language, 
  TransactionType, 
  TransactionStatus, 
  PaymentMethod, 
  WalletTransaction, 
  ValidatorLog, 
  AuditLog, 
  AppNotification 
} from './src/types';

// In-Memory Database to mimic PostgreSQL + Redis persistence
let balance = 12500;
let transactions: WalletTransaction[] = [
  {
    id: 'tx-1',
    type: TransactionType.TOP_UP,
    amount: 5000,
    timestamp: new Date(Date.now() - 30 * 60000).toISOString(), // 30 mins ago
    description: 'MTN MoMo Top-up',
    status: TransactionStatus.SUCCESS,
    paymentMethod: PaymentMethod.MTN_MOMO,
    reference: 'MOMO-73921-9310'
  },
  {
    id: 'tx-2',
    type: TransactionType.FARE_DEDUCTION,
    amount: 450,
    timestamp: new Date(Date.now() - 16 * 3600000).toISOString(), // 16 hours ago
    description: 'Bus Fare (Kigali City)',
    status: TransactionStatus.SUCCESS,
    paymentMethod: PaymentMethod.VAL_NFC
  },
  {
    id: 'tx-3',
    type: TransactionType.FARE_DEDUCTION,
    amount: 2800,
    timestamp: new Date(Date.now() - 2 * 86400000).toISOString(), // 2 days ago
    description: 'Simba Supermarket',
    status: TransactionStatus.SUCCESS,
    paymentMethod: PaymentMethod.BANK_CARD
  },
  {
    id: 'tx-4',
    type: TransactionType.TOP_UP,
    amount: 1500,
    timestamp: new Date(Date.now() - 3 * 86400000).toISOString(), // 3 days ago
    description: 'Received from Keza',
    status: TransactionStatus.SUCCESS,
    paymentMethod: PaymentMethod.BANK_CARD
  }
];

let recentTrips = [
  {
    id: 'trip-1',
    from: 'Kimironko',
    to: 'Nyabugogo',
    timestamp: new Date().toISOString(),
    amount: 500,
    status: 'COMPLETED',
    line: '101',
    type: 'Directions Bus'
  },
  {
    id: 'trip-2',
    from: 'Gikondo',
    to: 'Downtown',
    timestamp: new Date(Date.now() - 3600000).toISOString(),
    amount: 300,
    status: 'COMPLETED',
    line: '203',
    type: 'Contactless'
  },
  {
    id: 'trip-3',
    from: 'Remera',
    to: 'Kanombe',
    timestamp: new Date(Date.now() - 86400000).toISOString(),
    amount: 450,
    status: 'COMPLETED',
    line: '501',
    type: 'Directions Bus'
  }
];

let validatorLogs: ValidatorLog[] = [
  {
    id: 'vlog-1',
    validatorId: 'VAL-KIGALI-104',
    busNumber: 'RAA 104 C',
    routeLine: 'Line 101',
    passengerPhone: '+250 788 000 000',
    amount: 450,
    timestamp: new Date(Date.now() - 16 * 3600000).toISOString(),
    type: 'NFC',
    status: 'APPROVED'
  }
];

let auditLogs: AuditLog[] = [
  {
    id: 'audit-1',
    action: 'SYSTEM_BOOT',
    details: 'Helox Tap Rwanda fintech payment gateway running securely on Cloud Run',
    timestamp: new Date().toISOString(),
    severity: 'INFO'
  }
];

let notifications: AppNotification[] = [
  {
    id: 'notif-1',
    title: 'Top-up Successful',
    message: 'Your wallet has been credited RWF 5,000 via MTN MoMo.',
    timestamp: new Date(Date.now() - 30 * 60000).toISOString(),
    read: false,
    type: 'WALLET'
  }
];

let currentUser = {
  name: 'Jean Bosco',
  phone: '788000000',
  isLoggedIn: true
};

// Lazy initialization of Gemini client
let aiClient: GoogleGenAI | null = null;
function getGemini(): GoogleGenAI | null {
  if (!aiClient) {
    const key = process.env.GEMINI_API_KEY;
    if (key && key !== 'MY_GEMINI_API_KEY') {
      aiClient = new GoogleGenAI({
        apiKey: key,
        httpOptions: {
          headers: { 'User-Agent': 'aistudio-build' }
        }
      });
    }
  }
  return aiClient;
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Endpoints
  app.get('/api/health', (req, res) => {
    res.json({ status: 'healthy', platform: 'Helox Tap Rwanda Gateway' });
  });

  // Auth API
  app.post('/api/auth/login', (req, res) => {
    const { phone, password } = req.body;
    if (phone && password) {
      currentUser.isLoggedIn = true;
      currentUser.phone = phone.replace('+250', '').trim();
      currentUser.name = req.body.name || 'Jean Bosco';
      
      auditLogs.unshift({
        id: `audit-${Date.now()}`,
        action: 'USER_LOGIN',
        details: `Successful device authentication for phone +250 ${currentUser.phone}`,
        timestamp: new Date().toISOString(),
        severity: 'INFO'
      });
      
      res.json({ success: true, user: currentUser });
    } else {
      res.status(400).json({ success: false, error: 'Phone number and password required' });
    }
  });

  app.post('/api/auth/register', (req, res) => {
    const { name, phone } = req.body;
    if (name && phone) {
      currentUser.name = name;
      currentUser.phone = phone.replace('+250', '').trim();
      currentUser.isLoggedIn = true;
      
      auditLogs.unshift({
        id: `audit-${Date.now()}`,
        action: 'USER_REGISTER',
        details: `Created new secure wallet profile for customer: ${name}`,
        timestamp: new Date().toISOString(),
        severity: 'INFO'
      });
      
      res.json({ success: true, user: currentUser });
    } else {
      res.status(400).json({ success: false, error: 'Missing name or phone number' });
    }
  });

  app.post('/api/auth/logout', (req, res) => {
    currentUser.isLoggedIn = false;
    res.json({ success: true });
  });

  // Wallet API
  app.get('/api/wallet', (req, res) => {
    res.json({
      balance,
      currency: 'RWF',
      lastUpdated: new Date().toISOString(),
      transactions
    });
  });

  // Simulate Payments & MoMo Hooks
  app.post('/api/wallet/topup', (req, res) => {
    const { amount, method } = req.body;
    if (!amount || amount <= 0) {
      return res.status(400).json({ success: false, error: 'Invalid amount value.' });
    }

    const txId = `tx-topup-${Date.now().toString().slice(-6)}`;
    const newTx: WalletTransaction = {
      id: txId,
      type: TransactionType.TOP_UP,
      amount,
      timestamp: new Date().toISOString(),
      description: `${method === 'MTN_MOMO' ? 'MTN MoMo' : method === 'AIRTEL_MONEY' ? 'Airtel Money' : 'Bank Card'} Top-up`,
      status: TransactionStatus.PENDING,
      paymentMethod: method as PaymentMethod,
      reference: `REF-${Math.floor(10000 + Math.random() * 90000)}`
    };

    transactions.unshift(newTx);
    
    // Simulate real webhook push: payment settles after 2 seconds
    setTimeout(() => {
      const matchTx = transactions.find(t => t.id === txId);
      if (matchTx) {
        matchTx.status = TransactionStatus.SUCCESS;
        balance += amount;
        
        auditLogs.unshift({
          id: `audit-${Date.now()}`,
          action: 'MO_PAYMENT_SETTLED',
          details: `Webhook callback approved transaction ${txId}. Credited +RWF ${amount} directly.`,
          timestamp: new Date().toISOString(),
          severity: 'INFO'
        });

        notifications.unshift({
          id: `notif-${Date.now()}`,
          title: 'Top-up Settled',
          message: `Your balance has been updated (+RWF ${amount}).`,
          timestamp: new Date().toISOString(),
          read: false,
          type: 'WALLET'
        });
      }
    }, 2000);

    res.json({ success: true, transaction: newTx });
  });

  // Dynamic QR Code generation with cryptographic signatures simulation
  app.post('/api/ticket/generate', (req, res) => {
    const { routeId, routeName, fare } = req.body;
    const ticketId = `TICKET-${Math.floor(100000 + Math.random() * 900000)}`;
    const expiresAt = new Date(Date.now() + 15 * 60000).toISOString(); // 15 mins expiry
    
    const qrPayload = JSON.stringify({
      ticketId,
      passenger: currentUser.name,
      routeId,
      fare,
      generatedAt: new Date().toISOString(),
      expiresAt,
      signature: `SHA256(${ticketId}|${currentUser.name}|HELOX-TAP-SECURE)`
    });

    res.json({
      id: ticketId,
      passengerName: currentUser.name,
      routeId,
      routeName,
      fare,
      timestamp: new Date().toISOString(),
      expiresAt,
      qrPayload
    });
  });

  // NFC & QR validator transaction deductions (The physical tapping interaction on Express)
  app.post('/api/validator/tap', (req, res) => {
    const { validatorId, mode, code, fare, line, routeName, offline } = req.body;
    const itemFare = Number(fare) || 500;
    
    if (balance < itemFare && !offline) {
      return res.status(400).json({ success: false, error: 'INSUFFICIENT_FUNDS' });
    }

    // Deduct
    if (!offline) {
      balance -= itemFare;
    }

    const logId = `vlog-${Date.now()}`;
    const txId = `tx-tap-${Date.now().toString().slice(-6)}`;

    // Add to transaction log
    const newTx: WalletTransaction = {
      id: txId,
      type: TransactionType.FARE_DEDUCTION,
      amount: itemFare,
      timestamp: new Date().toISOString(),
      description: `Bus Fare (${line || 'Kigali Transit'})`,
      status: offline ? TransactionStatus.PENDING : TransactionStatus.SUCCESS,
      paymentMethod: mode === 'QR' ? PaymentMethod.VAL_QR : PaymentMethod.VAL_NFC
    };
    transactions.unshift(newTx);

    // Add to Trip list
    const [from, to] = (routeName || 'Kigali -> Transit').split('—').map((s: string) => s.trim());
    recentTrips.unshift({
      id: `trip-${Date.now()}`,
      from: from || 'Kigali Center',
      to: to || 'Terminal',
      timestamp: new Date().toISOString(),
      amount: itemFare,
      status: offline ? 'OFFLINE_PENDING' : 'COMPLETED',
      line: line || '402',
      type: mode === 'QR' ? 'QR Ticket' : 'Contactless'
    });

    const newLog: ValidatorLog = {
      id: logId,
      validatorId: validatorId || 'VAL-KIGALI-CENTRE',
      busNumber: 'KIGALI RAA 203',
      routeLine: line ? `Line ${line}` : 'Line 402',
      passengerPhone: `+250 ${currentUser.phone}`,
      amount: itemFare,
      timestamp: new Date().toISOString(),
      type: mode === 'QR' ? 'QR' : 'NFC',
      status: offline ? 'OFFLINE_QUEUED' : 'APPROVED'
    };
    validatorLogs.unshift(newLog);

    auditLogs.unshift({
      id: `audit-${Date.now()}`,
      action: offline ? 'OFFLINE_TAP' : 'CONTACTLESS_TAP',
      details: `${mode} payment processed by ${newLog.validatorId}. deducted ${itemFare} RWF for route ${routeName || 'Unspecified'}. Sync status: ${offline ? 'Delayed' : 'Instant'}`,
      timestamp: new Date().toISOString(),
      severity: offline ? 'WARNING' : 'INFO'
    });

    res.json({
      success: true,
      log: newLog,
      transactionId: txId,
      remainingBalance: balance
    });
  });

  // Admin Dashboard info
  app.get('/api/system/stats', (req, res) => {
    const totalRev = transactions
      .filter(t => t.type === TransactionType.FARE_DEDUCTION && t.status === TransactionStatus.SUCCESS)
      .reduce((sum, t) => sum + t.amount, 114300); // base initial revenues loaded

    const pendingLogs = validatorLogs.filter(v => v.status === 'OFFLINE_QUEUED').length;

    res.json({
      revenueRwf: totalRev,
      activePassengers: currentUser.isLoggedIn ? 2341 : 2340,
      onlineValidators: 42,
      fraudAlertCount: pendingLogs > 3 ? 1 : 0
    });
  });

  app.get('/api/system/logs', (req, res) => {
    res.json({
      validatorLogs,
      auditLogs,
      notifications
    });
  });

  // Mark all notifications read
  app.post('/api/notifications/read', (req, res) => {
    notifications.forEach(n => n.read = true);
    res.json({ success: true });
  });

  // Kigali Route Intelligent Assistant (Powered by Gemini 3.5 Flash)
  app.post('/api/gemini/assist', async (req, res) => {
    const { prompt } = req.body;
    if (!prompt) {
      return res.status(400).json({ error: 'Prompt is required' });
    }

    const ai = getGemini();

    if (!ai) {
      // Graceful fallback system in case Gemini API key is missing
      console.log('Gemini client not initialized. Using smart local rule-based router.');
      const normalizedPrompt = prompt.toLowerCase();
      let answer = "I am the Helox Tap Route Assistant. I can help you plan your journey in Kigali!\n\n";
      
      if (normalizedPrompt.includes('kimironko')) {
        answer += "To travel to **Kimironko** from Downtown:\n- Take **Line 101** (Downtown — Kimironko) at Platform 3.\n- **Fare:** RWF 450.\n- **Duration:** ~25 minutes via SOPETRAD, Gikondo and Remera.\n\nWould you like me to book a dynamic QR ticket for you?";
      } else if (normalizedPrompt.includes('nyabugogo') || normalizedPrompt.includes('remera')) {
        answer += "To match Nyabugogo to Remera:\n- Take **Line 402** (Nyabugogo — Remera).\n- **Fare:** RWF 500.\n- **Duration:** ~35 minutes via CBD and Kacyiru.\n- Available buses run every 10 minutes.";
      } else if (normalizedPrompt.includes('balance') || normalizedPrompt.includes('wallet') || normalizedPrompt.includes('pay')) {
        answer += "Your current Helox Tap wallet has **RWF " + balance.toLocaleString() + "**. You can easily top up using MTN MoMo or Airtel Money directly inside the Wallet tab. To ride, hold your phone near any bus validator using NFC tap or generate a static Bus Pass QR ticket.";
      } else {
        answer += "Here is the list of active public transport lanes in Kigali:\n1. **Line 101:** Downtown — Kimironko (RWF 450)\n2. **Line 402:** Nyabugogo — Remera (RWF 500)\n3. **Line 203:** Gikondo — Downtown (RWF 300)\n4. **Line 304:** Kicukiro Centre — Nyabugogo (RWF 400)\n5. **Line 501:** Remera — Kanombe (RWF 450)\n\nLet me know which route you would like to analyze!";
      }
      return res.json({ text: answer });
    }

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3.5-flash',
        contents: prompt,
        config: {
          systemInstruction: `You are the local Kigali Transit Smart Assistant for Helox Tap Rwanda.
Your name is "Helox Assistant". You are an expert in public transportation in Rwanda.
Answer questions about the Kigali routes, bus lines (Line 101: Downtown-Kimironko, Line 402: Nyabugogo-Remera, Line 203: Gikondo-Downtown, Line 304: Kicukiro-Nyabugogo, Line 501: Remera-Kanombe), fare prices (usually between RWF 300 and 500), payment methods (NFC tap, QR Tickets, MTN MoMo topup), and offline-first queue syncing. Keep your response helpful, concise, well-formatted using markdown, and encourage the use of cashless transport in Rwanda. Always quote currency as RWF. Kinyarwanda/French terms are highly encouraged where helpful.`
        }
      });
      res.json({ text: response.text });
    } catch (err: any) {
      console.error('Gemini call error:', err);
      res.status(500).json({ error: 'Failed to query routing intelligence: ' + err.message });
    }
  });

  // Vite development middleware or production server setup
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req: express.Request, res: express.Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Helox Tap Rwanda backend running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
