
import { createBrowserRouter, RouterProvider } from "react-router-dom";

import LandingPage from "../pages/home/LandingPage";
import PostProject from "../pages/PostProject";
import SignupPage from "../pages/auth/SignupPage";
import Login from "../pages/auth/LoginPage";
import NotFound from "../pages/error/NotFound";

import AdminDashboard from "../pages/layouts/AdminDashboard";
import ContractorDashboard from "../pages/layouts/ContractorDashboard";
import CustomerDashboard from "../pages/layouts/CustomerDashboard";

import ProtectedRoute from "../components/public/ProtectedRoute";

import ContractorProfile from "../pages/ContractorProfile";
import ServiceDetailsPage from "../webservices/ServiceDetailsPage";

const router = createBrowserRouter([
  // Public Routes
  {
    path: "/",
    element: <LandingPage />,
  },
  {
    path: "/post-project",
    element: <PostProject />,
  },
  {
    path: "/contractors/:id",
    element: <ContractorProfile />,
  },
  {
    path: "/webservices/:slug",
    element: <ServiceDetailsPage />,
  },
  {
    path: "/Sign-up/:label",
    element: <SignupPage />,
  },
  {
    path: "/Login",
    element: <Login />,
  },

  // Admin Protected Route
  {
    element: <ProtectedRoute allowedRoles={["admin"]} />,
    children: [
      {
        path: "/AdminDashboard",
        element: <AdminDashboard />,
      },
    ],
  },

  // Customer Protected Route
  {
    element: <ProtectedRoute allowedRoles={["customer"]} />,
    children: [
      {
        path: "/CustomerDashboard",
        element: <CustomerDashboard />,
      },
    ],
  },

  // Contractor Protected Route
  {
    element: <ProtectedRoute allowedRoles={["contractor"]} />,
    children: [
      {
        path: "/ContractorDashboard",
        element: <ContractorDashboard />,
      },
    ],
  },

  // 404 Not Found
  {
    path: "*",
    element: <NotFound />,
  },
]);

export default function RouterConfig() {
  return <RouterProvider router={router} />;
}
