import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { NavbarComponent } from '../../shared/components/navbar/navbar.component';

@Component({
  selector: 'app-landing',
  standalone: true,
  imports: [RouterLink, NavbarComponent],
  templateUrl: './landing.component.html',
  styleUrl: './landing.component.css'
})
export class LandingComponent {
  features = [
    { icon: '🍔', title: 'Wide Selection', desc: 'Choose from hundreds of restaurants and thousands of dishes.' },
    { icon: '⚡', title: 'Fast Delivery', desc: 'Get your food delivered in 30 minutes or less.' },
    { icon: '📍', title: 'Location-Based', desc: 'See restaurants near you based on your pincode.' },
    { icon: '🔒', title: 'Secure Payments', desc: 'Multiple payment options with full security.' }
  ];

  steps = [
    { num: '1', title: 'Choose Restaurant', desc: 'Browse restaurants near your location' },
    { num: '2', title: 'Pick Your Food', desc: 'Add items to cart from the menu' },
    { num: '3', title: 'Pay & Track', desc: 'Pay securely and track your order live' }
  ];
}
