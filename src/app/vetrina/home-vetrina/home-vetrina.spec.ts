import { ComponentFixture, TestBed } from '@angular/core/testing';

import { HomeVetrinaComponent } from './home-vetrina';

describe('HomeVetrina', () => {
  let component: HomeVetrinaComponent;
  let fixture: ComponentFixture<HomeVetrinaComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HomeVetrinaComponent]
    })
    .compileComponents();

    fixture = TestBed.createComponent(HomeVetrinaComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
