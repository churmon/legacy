import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { GuestRoute, ProtectedRoute } from './components/ProtectedRoute';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { ChecklistFeed } from './pages/ChecklistFeedPage';
import { Layout } from './components/Layout';
import { AdminUsersPage } from './pages/AdminUsersPage';
import { MyChecklistsPage } from './pages/MyChecklistsPage';
import { ChecklistDetailPage } from './pages/ChecklistDetailPage';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />

          {/* Guest routes */}
          <Route
            path="/login"
            element={
              <GuestRoute>
                <LoginPage />
              </GuestRoute>
            }
          />
          <Route
            path="/register"
            element={
              <GuestRoute>
                <RegisterPage />
              </GuestRoute>
            }
          />

          {/* Authenticated routes sharing a single persistent Layout */}
          <Route
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            {/* <Route path="/create" element={<VehicleChecklistForm />} /> */}
            <Route path="/dashboard" element={<ChecklistFeed />} />
            <Route path="/my-checklists" element={<MyChecklistsPage />} />
            <Route path="/checklists/:checklistId" element={<ChecklistDetailPage />} />
            {/* <Route path="/profile" element={<ProfilePage />} /> */}

            {/* Admin routes (also inside Layout; remove from this group if they should not use the sidebar) */}
            <Route
              element={
                <ProtectedRoute allowedRoles={['admin']}>
                  <Outlet />
                </ProtectedRoute>
              }
            >
              <Route path="/admin/users" element={<AdminUsersPage />} />
              {/* <Route path="/admin/users/:userId" element={<UserDetailPage />} />
              <Route path="/admin/posts/:postId" element={<PostDetailPage />} /> */}
            </Route>
          </Route>

          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

// import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
// import { AuthProvider } from './context/AuthContext';
// import { GuestRoute, ProtectedRoute } from './components/ProtectedRoute';
// import { LoginPage } from './pages/LoginPage';
// import { RegisterPage } from './pages/RegisterPage';
// import { VehicleDashboard } from './components/VehicleDashboard';
// import { AdminPage } from './pages/AdminPage';
// import { UserDetailPage } from './pages/UserDetailPage';
// import { PostDetailPage } from './pages/PostDetailPage';
// import { VehicleChecklistForm } from './components/VehicleChecklistForm';
// import { ChecklistFeed } from './pages/ChecklistFeedPage';
// import MainPage from './pages/MainPage';
// import { Layout } from './components/Layout';

// export default function App() {
//   return (
//     <AuthProvider>
//       <BrowserRouter>
//         <Routes>
//           <Route path="/" element={<Navigate to="/dashboard" replace />} />
//           <Route
//             path="/login"
//             element={
//               <GuestRoute>
//                 <LoginPage />
//               </GuestRoute>
//             }
//           />
//           <Route
//             path="/register"
//             element={
//               <GuestRoute>
//                 <RegisterPage />
//               </GuestRoute>
//             }
//           />
//           <Route
//             path="/dashboard"
//             element={
//               <ProtectedRoute>
//                 {/* <VehicleDashboard /> */}
//                 {/* <VehicleChecklistForm /> */}
//                 <Layout>
//                   <MainPage />
//                 </Layout>
//               </ProtectedRoute>
//             }
//           />
//           <Route
//             path="/feed"
//             element={
//               <ProtectedRoute>
//                 {/* <VehicleDashboard /> */}
//                 <Layout>
//                   <ChecklistFeed />
//                 </Layout>
//               </ProtectedRoute>
//             }
//           />
//           <Route
//             path="/admin"
//             element={
//               <ProtectedRoute allowedRoles={['admin']}>
//                 <AdminPage />
//               </ProtectedRoute>
//             }
//           />
//           <Route
//             path="/admin/users/:userId"
//             element={
//               <ProtectedRoute allowedRoles={['admin']}>
//                 <UserDetailPage />
//               </ProtectedRoute>
//             }
//           />
//           <Route
//             path="/admin/posts/:postId"
//             element={
//               <ProtectedRoute allowedRoles={['admin']}>
//                 <PostDetailPage />
//               </ProtectedRoute>
//             }
//           />
//           <Route path="*" element={<Navigate to="/dashboard" replace />} />
//         </Routes>
//       </BrowserRouter>
//     </AuthProvider>
//   );
// }