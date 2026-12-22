"use client"
import { useState } from 'react';
import { Box, Button, CircularProgress, Alert } from '@mui/material';
import './styles/ContactForm.css';

const ContactForm = () => {
  const [form, setForm] = useState({
    name: "",
    email: "",
    message: "",
  });
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState(null); // 'success' | 'error' | null

  const handleChange = (e) => {
    const { target } = e;
    const { name, value } = target;

    setForm({
      ...form,
      [name]: value,
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    
    if (loading || !form.name.trim() || !form.email.trim() || !form.message.trim()) return;
    setLoading(true);
    setStatus(null);
    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
        signal: AbortSignal.timeout(22000),
      });
      if (!response.ok) throw new Error('Submission failed');

      // Success
      setLoading(false);
      setStatus('success');
      setForm({ name: "", email: "", message: "" });
      setTimeout(() => setStatus(null), 5000);
      
      
    } catch (error) {
      console.error('Contact form error:', error);
      setLoading(false);
      setStatus('error');
      
      setTimeout(() => setStatus(null), 10000);
    }
  };

  const handleRetry = () => {
    setStatus(null);
  };

  return (
    <Box className="contact-form-container">
      <div className='contact-form-title'>
        <p className=''>Let's connect!</p>
      </div>
      
      {status === 'success' && (
        <Alert severity="success" sx={{ mb: 2 }}>
          Thanks! I'll get back to you soon.
        </Alert>
      )}
      {status === 'error' && (
        <Alert 
          severity="error" 
          sx={{ mb: 2 }}
          action={
            <Button color="inherit" size="small" onClick={handleRetry}>
              Try Again
            </Button>
          }
        >
          Something went wrong. Please check your connection and try again.
        </Alert>
      )}
      
      <form onSubmit={handleSubmit} className="contact-form">
        <input
          type="text"
          name="name"
          required
          maxLength={120}
          placeholder="Name"
          value={form.name}
          onChange={handleChange}
        />
        <input
          type="email"
          name="email"
          required
          maxLength={254}
          placeholder="Email"
          value={form.email}
          onChange={handleChange}
        />
        <textarea
          name="message"
          required
          maxLength={5000}
          placeholder="Message"
          value={form.message}
          onChange={handleChange}
        />
        <p className="text-sm text-gray-400">Your message and limited security metadata (including IP addresses and browser details) are stored privately for up to 30 days for contact follow-up and abuse prevention. Please do not include passwords, payment details, or sensitive health information.</p>
        <Button
          type="submit"
          variant="contained"
          className="contact-button"
          color="primary"
          fullWidth
          disabled={loading}
          endIcon={loading && <CircularProgress size={24} color="inherit" />}
        >
          {loading ? 'Sending...' : 'Submit'}
        </Button>
      </form>
    </Box>
  );
};

export default ContactForm;
