import type { Models } from 'appwrite';

export interface UserProfile extends Models.Row {
  userId: string;
  name: string;
  surname: string;
  phone?: string;
  email?: string;
  img?: string | null;
  role?: string;
  blocked?: boolean;
}

export interface Vehicle extends Models.Row {
  userId: string;
  comments?: string;
  model?: string;
  items: string[];
  regNumber: string;
  images: string[];
}

export interface CreateVehicleInput {
  comments?: string;
  model?: string;
  items: string[];
  regNumber: string;
  images: File[];
}