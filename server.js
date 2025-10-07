// server.js
require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const bodyParser = require('body-parser');
const nodemailer = require('nodemailer');
const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');

const app = express();
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// --- Connect MongoDB ---
mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log(' MongoDB Connected'))
  .catch((err) => console.error(' MongoDB Error:', err));

// --- Model ---
const Donation = mongoose.model('Donation', {
  name: String,
  email: String,
  amount: Number,
  purpose: String,
  paymentMethod: String,
  date: { type: Date, default: Date.now },
});


app.post('/test', (req, res) => {
  console.log('POST /test hit', req.body);
  res.json({ message: 'Test POST works!', data: req.body });
});



// checking the linnk
app.get('/', (req, res) => {
  res.send('✅ Server is running!');
});

// --- Route for  donation
app.post('/donate', async (req, res) => {
  try {
    const { name, email, amount, purpose, paymentMethod } = req.body;

    
    const newDonation = new Donation({ name, email, amount, purpose, paymentMethod });
    await newDonation.save();

    // Generate receipt
    const receiptPath = await generateReceipt(newDonation);

    
    await sendReceiptEmail(name, email, receiptPath);

    res.status(200).json({ message: 'Donation recorded and receipt sent!' });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Server error' });
  }
});

//  PDF 
function generateReceipt(donation) {
  return new Promise((resolve) => {
    const dir = './receipts';
    if (!fs.existsSync(dir)) fs.mkdirSync(dir);

    const fileName = `receipt_${Date.now()}.pdf`;
    const filePath = path.join(dir, fileName);
    const doc = new PDFDocument();

    doc.pipe(fs.createWriteStream(filePath));
    doc.fontSize(22).text('Donation Receipt', { align: 'center' });
    doc.moveDown();

    doc.fontSize(12).text(`Name: ${donation.name}`);
    doc.text(`Email: ${donation.email}`);
    doc.text(`Amount: ₹${donation.amount}`);
    doc.text(`Purpose: ${donation.purpose}`);
    doc.text(`Payment Method: ${donation.paymentMethod}`);
    doc.text(`Date: ${donation.date.toLocaleString()}`);
    doc.moveDown();
    doc.text('Thank you for your generous contribution!', { align: 'center' });

    doc.end();
    doc.on('finish', () => resolve(filePath));
  });
}

// sending email
async function sendReceiptEmail(name, email, receiptPath) {
  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: { user: process.env.EMAIL_USER, pass: process.env.EMAIL_PASS },
  });

  await transporter.sendMail({
    from: process.env.EMAIL_USER,
    to: email,
    subject: 'Donation Receipt - Thank You!',
    text: `Dear ${name},\n\nThank you for your donation.\nPlease find your receipt attached.\n\nBest regards,\nDonation Team`,
    attachments: [{ filename: 'DonationReceipt.pdf', path: receiptPath }],
  });

  console.log(`📧 Email sent to ${email}`);
}

// starting the servver
const PORT = 3000;
app.listen(PORT, () => console.log(`🚀 Server running on port ${PORT}`));
