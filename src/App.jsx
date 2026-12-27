import { Link, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import PersonsList from './pages/PersonsList';
import PersonForm from './pages/PersonForm';
import PersonDetail from './pages/PersonDetail';
import FamilyTree from './pages/FamilyTree';
import Relationships from './pages/Relationships';

function NotFound() {
  return (
    <div className="card px-6 py-16 text-center">
      <p className="text-sm font-semibold text-indigo-600">404</p>
      <h1 className="mt-2 text-2xl font-bold text-slate-900">Page not found</h1>
      <p className="mt-1 text-sm text-slate-500">
        The page you are looking for does not exist or has moved.
      </p>
      <Link to="/" className="btn-primary mt-6">
        Go to Dashboard
      </Link>
    </div>
  );
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<Dashboard />} />
        <Route path="/persons" element={<PersonsList />} />
        <Route path="/persons/new" element={<PersonForm />} />
        <Route path="/persons/:id" element={<PersonDetail />} />
        <Route path="/persons/:id/edit" element={<PersonForm />} />
        <Route path="/tree" element={<FamilyTree />} />
        <Route path="/relationships" element={<Relationships />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
