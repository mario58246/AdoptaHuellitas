import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { HISTORIAS_MUESTRA } from './historias.data';

@Component({
  selector: 'app-historias',
  imports: [RouterLink],
  templateUrl: './historias.component.html',
  styleUrl: './historias.component.css',
})
export class HistoriasComponent {
  readonly historias = HISTORIAS_MUESTRA;
}
