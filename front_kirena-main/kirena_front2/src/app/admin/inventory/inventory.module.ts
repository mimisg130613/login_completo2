import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { PrimengModule } from '../../primeng/primeng.module';
import { PetComponent } from './pet/pet.component';
import { BreedComponent } from './breed/breed.component';
import { ProductComponent } from './product/product.component';

@NgModule({
  declarations: [BreedComponent, PetComponent, ProductComponent],
  imports: [CommonModule, FormsModule, ReactiveFormsModule, PrimengModule],
  exports: [BreedComponent, PetComponent, ProductComponent]
})
export class InventoryModule { }
