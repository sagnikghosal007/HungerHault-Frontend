import { Component, inject, signal, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { NavbarComponent } from '../../shared/components/navbar/navbar.component';
import { CustomerService } from '../../core/services/customer.service';
import { AuthService } from '../../core/services/auth.service';
import { CustomerProfileResponse, UpdateProfileRequest } from '../../core/models/customer.model';

@Component({
  selector: 'app-user-management',
  standalone: true,
  imports: [CommonModule, FormsModule, NavbarComponent],
  templateUrl: './user-management.component.html',
  styleUrl: './user-management.component.css'
})
export class UserManagementComponent implements OnInit {
  private customerService = inject(CustomerService);
  private authService     = inject(AuthService);

  currentUserId = localStorage.getItem('customerId') || '';

  allUsers    = signal<CustomerProfileResponse[]>([]);
  loading     = signal(true);
  actionError = signal('');

  searchQuery = '';
  roleFilter  = 'ALL';
  roles = ['ALL', 'CUSTOMER', 'RESTAURANT_OWNER', 'DELIVERY_AGENT', 'ADMIN'];

  // ── Edit modal ───────────────────────────────────────────────────────────
  editUser    = signal<CustomerProfileResponse | null>(null);
  editName    = '';
  editPhone   = '';
  editAddress = '';
  editSaving  = signal(false);

  get filteredUsers() {
    let users = this.allUsers();
    if (this.roleFilter !== 'ALL') users = users.filter(u => u.role === this.roleFilter);
    if (this.searchQuery.trim()) {
      const q = this.searchQuery.toLowerCase();
      users = users.filter(u =>
        u.name?.toLowerCase().includes(q) || u.email?.toLowerCase().includes(q)
      );
    }
    return users;
  }

  ngOnInit() {
    this.loadUsers();
  }

  loadUsers() {
    this.loading.set(true);
    this.customerService.getAllCustomers().subscribe({
      next:  (c) => { this.allUsers.set(c); this.loading.set(false); },
      error: ()  => this.loading.set(false)
    });
  }

  roleClass(role: string): string {
    const map: Record<string, string> = {
      CUSTOMER:         'primary',
      RESTAURANT_OWNER: 'warning',
      DELIVERY_AGENT:   'success',
      ADMIN:            'secondary'
    };
    return map[role] || 'secondary';
  }

  // ── Delete (soft-deactivate) ─────────────────────────────────────────────
  deleteUser(user: CustomerProfileResponse) {
    if (!confirm(`Deactivate "${user.name || user.email}"? They will no longer be able to log in.`)) return;
    this.actionError.set('');
    this.customerService.deleteUserByAdmin(user.customerId).subscribe({
      next: () => {
        // Update the local list — mark as inactive instead of removing
        this.allUsers.update(users =>
          users.map(u => u.customerId === user.customerId ? { ...u, active: false } : u)
        );
      },
      error: () => this.actionError.set('Failed to deactivate user. Please try again.')
    });
  }

  // ── Open edit modal ──────────────────────────────────────────────────────
  openEdit(user: CustomerProfileResponse) {
    this.editUser.set(user);
    this.editName    = user.name    || '';
    this.editPhone   = user.phone   || '';
    this.editAddress = user.address || '';
    this.actionError.set('');
  }

  closeEdit() {
    this.editUser.set(null);
  }

  saveEdit() {
    const user = this.editUser();
    if (!user) return;
    this.editSaving.set(true);
    this.actionError.set('');

    const request: UpdateProfileRequest = {
      name:    this.editName,
      phone:   this.editPhone,
      address: this.editAddress,
      pincode: user.pincode || ''
    };

    this.customerService.updateUserByAdmin(user.customerId, request).subscribe({
      next: (updated) => {
        this.allUsers.update(users =>
          users.map(u => u.customerId === updated.customerId ? updated : u)
        );
        this.editSaving.set(false);
        this.closeEdit();
      },
      error: () => {
        this.actionError.set('Failed to update user. Please try again.');
        this.editSaving.set(false);
      }
    });
  }
}
