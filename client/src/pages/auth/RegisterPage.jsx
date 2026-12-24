import { useState } from 'react';
import { Link } from 'react-router-dom';
import { getErrorMessage } from '../../api/axios.js';
import Button from '../../components/Button.jsx';
import ErrorMessage from '../../components/ErrorMessage.jsx';
import Input from '../../components/Input.jsx';
import { useAuth } from '../../hooks/useAuth.js';
import AuthShell from './AuthShell.jsx';

function RegisterPage() {
  const { register } = useAuth();
  const [values, setValues] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
  });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [loading, setLoading] = useState(false);

  function updateField(event) {
    setValues((current) => ({ ...current, [event.target.name]: event.target.value }));
    setErrors((current) => ({ ...current, [event.target.name]: '' }));
    setServerError('');
  }

  async function handleSubmit(event) {
    event.preventDefault();
    if (loading) return;
    const nextErrors = {};
    if (!values.name.trim()) nextErrors.name = 'Name is required.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) {
      nextErrors.email = 'Enter a valid email address.';
    }
    if (values.password.length < 8 || !/[A-Za-z]/.test(values.password) || !/[0-9]/.test(values.password)) {
      nextErrors.password = 'Use at least 8 characters, including a letter and a number.';
    }
    if (values.confirmPassword !== values.password) nextErrors.confirmPassword = 'Passwords do not match.';
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    setLoading(true);
    setServerError('');
    try {
      await register(values.name.trim(), values.email.trim(), values.password, values.phone);
    } catch (error) {
      setServerError(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }

  return (
    <AuthShell
      title="Create your account"
      description="Get started with simple, real-time delivery management."
      footer={<>Already have an account? <Link to="/login" className="font-semibold text-blue-700 hover:text-blue-800">Sign in</Link></>}
    >
      <form className="space-y-4" onSubmit={handleSubmit} noValidate>
        <ErrorMessage message={serverError} />
        <Input
          id="name"
          name="name"
          label="Full name"
          type="text"
          autoComplete="name"
          placeholder="Your name"
          value={values.name}
          onChange={updateField}
          error={errors.name}
        />
        <Input
          id="email"
          name="email"
          label="Email address"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          value={values.email}
          onChange={updateField}
          error={errors.email}
        />
        <Input
          id="phone"
          name="phone"
          label="Phone number (optional)"
          type="tel"
          autoComplete="tel"
          placeholder="+91 98765 43210"
          value={values.phone}
          onChange={updateField}
        />
        <Input
          id="password"
          name="password"
          label="Password"
          type="password"
          autoComplete="new-password"
          placeholder="At least 8 characters, with a letter and number"
          value={values.password}
          onChange={updateField}
          error={errors.password}
        />
        <Input
          id="confirmPassword"
          name="confirmPassword"
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          placeholder="Enter your password again"
          value={values.confirmPassword}
          onChange={updateField}
          error={errors.confirmPassword}
        />
        <Button type="submit" className="mt-2 w-full" loading={loading}>
          {loading ? 'Creating account…' : 'Create account'}
        </Button>
      </form>
    </AuthShell>
  );
}

export default RegisterPage;
