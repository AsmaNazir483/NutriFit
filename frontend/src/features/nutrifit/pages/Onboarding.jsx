import { useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { Activity, Leaf } from 'lucide-react';
import { toast } from 'sonner';
import { useNutriFit } from '../store';
import { Button, Field } from '../components/ui';

// Shown once, right after sign-up, until the user has filled in their details and goals.
export default function Onboarding() {
  const { profile, setProfile } = useNutriFit();
  const navigate = useNavigate();
  const [form, setForm] = useState({ ...profile, age: '', height: '', weight: '', targetWeight: '' }); // placeholders from the server are blanked so the user types real values
  const change = e => setForm(f => ({ ...f, [e.target.name]: e.target.value }));
  const first = (profile.name || '').split(' ')[0] || 'there';

  const submit = e => {
    e.preventDefault();
    setProfile({
      ...profile, ...form,
      age: Number(form.age), height: Number(form.height), weight: Number(form.weight), targetWeight: Number(form.targetWeight),
      onboarded: true,
    });
    toast.success('Your profile is ready. Welcome to NutriFit!');
    navigate({ to: '/' });
  };

  return <div className="flex min-h-dvh items-start justify-center bg-background px-4 py-10">
    <div className="panel w-full max-w-2xl">
      <div className="mb-6 flex items-center gap-2 text-xl font-bold text-primary"><Activity/> NutriFit.</div>
      <h1 className="text-2xl font-semibold">Welcome, {first}! <Leaf className="inline size-5 text-primary"/></h1>
      <p className="mb-6 mt-2 text-sm leading-6 text-muted-foreground">Tell us a little about you so NutriFit can set up your dashboard, calculate your BMI and track your goals. You can change all of this later in your profile.</p>
      <form onSubmit={submit}>
        <div className="form-grid">
          <Field label="Age" name="age" type="number" min={18} max={120} value={form.age} onChange={change} required/>
          <Field label="Gender" name="gender" options={['Female','Male','Non-binary','Prefer not to say']} value={form.gender} onChange={change}/>
          <Field label="Height (cm)" name="height" type="number" min={50} max={250} step="any" value={form.height} onChange={change} required/>
          <Field label="Current weight (kg)" name="weight" type="number" min={1} max={500} step="any" value={form.weight} onChange={change} required/>
          <Field label="Target weight (kg)" name="targetWeight" type="number" min={1} max={500} step="any" value={form.targetWeight} onChange={change} required/>
          <Field label="Fitness goal" name="goal" value={form.goal} onChange={change} options={['Stay fit & healthy','Lose weight','Build muscle','Improve endurance']}/>
          <Field label="Activity level" name="activity" value={form.activity} onChange={change} options={['Sedentary','Lightly active','Moderately active','Very active']}/>
          <Field label="Dietary preference" name="diet" value={form.diet} onChange={change} options={['Balanced','Vegetarian','Vegan','Pescatarian']}/>
          <Field label="Health concerns (optional)" name="concerns" type="textarea" value={form.concerns} onChange={change} full/>
        </div>
        <div className="form-actions"><Button type="submit">Save and go to my dashboard</Button></div>
      </form>
    </div>
  </div>;
}
