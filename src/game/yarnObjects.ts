import type * as ThreeNamespace from 'three'
import type { Mesh, Object3D, Texture } from 'three'

type YarnTubeCurve = ConstructorParameters<typeof ThreeNamespace.TubeGeometry>[0]

export const COLORS = {
  r: '#e8485a',
  p: '#ff8fb8',
  o: '#ff933d',
  y: '#ffcc3d',
  g: '#4cbb6c',
  m: '#63d8c0',
  b: '#4a9fe8',
  n: '#3d55a8',
  v: '#9b78e0',
  w: '#f7f3ea',
  c: '#f3d9a8',
  t: '#c98d55',
  d: '#7d5138',
  k: '#33282c',
} as const

export type ColorCode = keyof typeof COLORS

// Colour revealed under each outer colour
export const INNER: Record<ColorCode, ColorCode> = {
  r: 'y',
  p: 'm',
  o: 'b',
  y: 'v',
  g: 'p',
  m: 'o',
  b: 'y',
  n: 'o',
  v: 'g',
  w: 'r',
  c: 'b',
  t: 'g',
  d: 'c',
  k: 'w',
}

export type HtmlShape = 'S' | 'D' | 'B' | 'C' | 'K' | 'T'
export type HtmlTier = 'Easy' | 'Medium' | 'Hard'
export type YarnObjectDef = { name: string; tier: HtmlTier; parts: string[] }

const O = (name: string, tier: HtmlTier, parts: string): YarnObjectDef => ({
  name,
  tier,
  parts: parts.split('|'),
})

export const YARN_OBJECTS: YarnObjectDef[] = [
  O('Apple', 'Easy', 'S r 0,0,0 1.2,1.1,1.1|C d 0,1.25,0 .1,.3,.1 0,-12|S g .45,1.3,0 .45,.12,.25 0,25'),
  O('Lemon', 'Easy', 'S y 0,0,0 1.4,1,1|K y 1.45,0,0 .3,.25,.3 0,-90|K y -1.45,0,0 .3,.25,.3 0,90|S g .3,1.05,0 .5,.12,.25 0,20'),
  O('Pear', 'Easy', 'S g 0,-.45,0 1.1,1,1.1|S g 0,.55,0 .7,.8,.7|C d 0,1.45,0 .08,.3,.08 0,-15|S m .4,1.45,0 .4,.1,.22 0,25'),
  O('Cherries', 'Easy', 'S r .7,-.6,0 .65,.65,.65 m|C g .4,.35,0 .07,.65,.07 0,28|C g -.4,.35,0 .07,.65,.07 0,-28|S g .35,1.0,0 .5,.13,.28 0,15'),
  O('Peach', 'Easy', 'S o .28,0,0 1,1.1,1 m|S p 0,-.2,.55 .7,.7,.55|C d 0,1.15,0 .09,.22,.09|S g .5,1.15,0 .55,.1,.3 0,20'),
  O('Fish', 'Easy', 'S o 0,0,0 1.3,.9,.6|K y -1.6,0,0 .7,.5,.2 0,-90|K y 0,.95,0 .4,.35,.12|S w .65,.25,.52 .22,.22,.12|S k .7,.25,.64 .1,.1,.06|T r 1.25,-.15,0 .18,.18,.5 0,90'),
  O('Orange', 'Easy', 'S o 0,0,0 1.2,1.15,1.2|S g .35,1.18,0 .45,.1,.22 0,15|C d 0,1.2,0 .08,.15,.08|S k .35,.2,1.14 .08,.11,.05 m|T r 0,-.15,1.16 .15,.1,.2'),
  O('Ice Cream Cone', 'Easy', 'K t 0,-1,0 .8,1.1,.8 180,0|T c 0,.1,0 .78,.78,.6 90,0|S p 0,.45,0 .95,.6,.95|S m 0,1.15,0 .75,.55,.75|S c 0,1.75,0 .52,.45,.52|S r 0,2.25,0 .22,.22,.22'),
  O('Cupcake', 'Easy', 'C b 0,-.9,0 .85,.55,.85|T w 0,-.35,0 .85,.85,.6 90,0|S p 0,0,0 1.05,.5,1.05|S w 0,.45,0 .78,.42,.78|S p 0,.85,0 .5,.36,.5|S r 0,1.3,0 .28,.28,.28|C g .1,1.62,0 .04,.2,.04 0,-20'),
  O('Gift Box', 'Easy', 'B r 0,-.4,0 1.1,.85,1|B p 0,.55,0 1.2,.18,1.1|B y 0,-.4,0 .2,.87,1.03|B y 0,.57,0 .22,.19,1.13|T y .4,1,0 .35,.3,.8 0,25 m|S y 0,.85,0 .18,.18,.18'),
  O('Grapes', 'Easy', 'S v -.7,.5,0 .45,.45,.45|S v 0,.55,.15 .45,.45,.45|S v .7,.5,0 .45,.45,.45|S v -.38,-.1,.1 .45,.45,.45|S v .38,-.1,.1 .45,.45,.45|S v 0,-.7,0 .45,.45,.45|C d 0,1.15,0 .09,.3,.09|S g .45,1.1,.1 .45,.12,.3 0,20'),
  O('Duck', 'Easy', 'S y 0,-.4,0 1.25,.85,.9|S y .65,.75,0 .65,.62,.6|S o 1.35,.6,0 .42,.16,.32|S k 1,.95,.48 .08,.09,.05|S k 1,.95,-.48 .08,.09,.05|S c -.15,-.3,.85 .65,.4,.18 0,15|K y -1.3,0,0 .4,.45,.4 0,60|S b 0,-1.35,0 1.8,.15,1.1'),
  O('Pineapple', 'Easy', 'S y 0,-.45,0 .9,1.15,.9|T o 0,-.8,0 .8,.8,.4 90,0|T o 0,-.2,0 .88,.88,.4 90,0|K g 0,1.15,0 .22,.65,.22|K g .35,.95,0 .2,.55,.15 0,-35 m|K m 0,.95,.3 .18,.5,.18 35,0|S k .28,-.4,.87 .09,.11,.06 m'),
  O('Rocket', 'Easy', 'C w 0,0,0 .65,1,.65|K r 0,1.55,0 .65,.55,.65|T y 0,.35,.62 .28,.28,.3|S b 0,.35,.6 .26,.26,.12|K r .8,-.8,0 .35,.55,.15 m|C n 0,-1.12,0 .45,.14,.45|K o 0,-1.6,0 .4,.35,.4 180,0|K y 0,-2,0 .2,.25,.2 180,0'),
  O('Watermelon', 'Easy', 'D r 0,0,0 1.6,1.3,.55 180,0|D w 0,0,0 1.75,1.45,.5 180,0|D g 0,0,0 1.9,1.6,.45 180,0|S k .55,-.4,.5 .08,.13,.06 m|S k 0,-.8,.52 .08,.13,.06|S k 1,-.2,.45 .08,.13,.06 m|S p .35,-.25,.55 .12,.07,.04 m'),
  O('Chick', 'Easy', 'S y 0,-.4,0 1,.95,.9|S y 0,.8,0 .68,.65,.65|S y .95,-.35,0 .25,.5,.45 0,25 m|K o 0,.7,.75 .18,.22,.18 90,0|S k .25,.98,.58 .09,.09,.09 m|S o .38,-1.35,.3 .3,.12,.4 m|K y 0,1.6,0 .12,.22,.12'),
  O('Turtle', 'Easy', 'D g 0,-.3,0 1.3,.95,1.1|C t 0,-.4,0 1.35,.12,1.15|S m 1.6,-.1,0 .48,.45,.45|S k 1.9,.05,.3 .09,.09,.09|S m .8,-.65,.8 .35,.25,.35 m|S m .8,-.65,-.8 .35,.25,.35 m|K m -1.55,-.45,0 .18,.3,.18 0,90|S y 0,.65,0 .4,.1,.4'),
  O('Sailboat', 'Medium', 'B r 0,-1,0 1.3,.3,.6|B w 0,-.65,0 1.45,.07,.68|K r 1.55,-.9,0 .35,.35,.4 0,-90|C d 0,.55,0 .07,1.2,.07|K w .65,.55,0 .7,.9,.07|K y -.55,.4,0 .55,.7,.07|B p .25,1.75,0 .25,.15,.03|S w -.6,-.95,.62 .14,.14,.05|S w 0,-.95,.62 .14,.14,.05|S b 0,-1.45,0 1.9,.18,1'),
  O('Bee', 'Medium', 'S y 0,-.2,0 1.2,1,1|T k -.2,-.2,0 .92,.92,.7 0,0|S k .9,.25,.75 .11,.14,.08|S k .35,.25,.92 .11,.14,.08|T r .65,-.15,.92 .14,.1,.2|S w .35,1,0 .45,.7,.14 0,-30 m|C k .35,.95,.45 .04,.28,.04 30,-20|S k .48,1.22,.62 .12,.12,.12|K k -1.35,-.2,0 .18,.25,.18 0,90'),
  O('Banana', 'Medium', 'S y 0,-.45,0 .8,.4,.4|S y .75,-.2,0 .65,.37,.37 0,30 m|S y 1.3,.3,0 .55,.28,.28 0,55 m|S d 1.6,.75,0 .12,.2,.12 0,-35 m|S k .28,-.35,.4 .07,.09,.05 m|S p .48,-.55,.38 .12,.07,.05 m'),
  O('Airplane', 'Medium', 'S w 0,0,0 1.9,.55,.55|S r 1.65,0,0 .4,.38,.4|B b 0,-.15,0 .4,.07,2|B r -1.55,.6,0 .28,.5,.07|B b -1.6,.1,0 .25,.06,.75|S k 1.3,.25,.45 .1,.1,.05|S b .7,.2,.52 .14,.14,.05|S b .2,.2,.55 .14,.14,.05|S b -.3,.2,.54 .14,.14,.05|C y .35,-.35,1 .17,.3,.17 0,90|C y .35,-.35,-1 .17,.3,.17 0,90'),
  O('Wash Basin', 'Medium', 'C w 0,-1,0 .3,.7,.3|D w 0,0,0 1.25,.6,.9 180,0|T m 0,.02,0 1.15,.85,.5 90,0|C b 0,0,0 1,.04,.7|C y 0,.3,-.72 .1,.3,.1|C y 0,.58,-.48 .08,.25,.08 90,0|S r .4,.2,-.75 .14,.14,.14|S b -.4,.2,-.75 .14,.14,.14|T t 0,1.55,-.85 .75,.9,.8|S b 0,1.55,-.9 .7,.85,.08|B p .9,.2,.2 .22,.1,.16'),
  O('Pig', 'Medium', 'S p 0,0,0 1.3,1.1,1|C r 0,0,1.05 .42,.14,.3 90,0|S k .15,0,1.2 .06,.1,.04 m|S k .45,.42,.93 .09,.1,.06 m|K p .75,1.05,.2 .3,.4,.2 0,-30 m|C p .7,-1.1,.35 .24,.3,.24 m|T r -1.35,.2,0 .22,.22,.6'),
  O('Strawberry', 'Medium', 'K r 0,-.45,0 1.15,1.15,1.15 180,0|S r 0,.65,0 1.15,.55,1.15|S g .5,1.2,0 .55,.1,.22 0,15 m|S g 0,1.2,.45 .22,.1,.5|C d 0,1.45,0 .08,.25,.08|S y .45,.2,.9 .07,.1,.05 m|S y 0,-.35,.8 .07,.1,.05|S y 0,.65,1.12 .07,.1,.05|S k .25,.35,1.05 .09,.11,.06 m'),
  O('Whale', 'Medium', 'S b 0,0,0 1.6,1,1|S w .2,-.45,.1 1.35,.6,.98|S b -1.7,.3,0 .55,.22,.22 0,-30|S n -2.2,.85,0 .2,.5,.3 0,40|S n -2.25,.45,0 .55,.18,.3 0,10|S n .3,-.4,1 .5,.18,.3 0,-30|S w 1,.25,.78 .18,.18,.12|S k 1.05,.25,.89 .09,.09,.05|S p 1.2,-.05,.75 .17,.1,.08|C m .4,1.3,0 .07,.35,.07|S m .7,1.65,0 .35,.13,.13 0,-25|S m .1,1.65,0 .35,.13,.13 0,25'),
  O('Ladybug', 'Medium', 'D r 0,-.2,0 1.35,1.05,1.15|C k 0,-.3,0 1.3,.12,1.1|S k 1.25,-.05,0 .55,.55,.6|S w 1.7,.1,.25 .12,.13,.08 m|C k 1.4,.65,.25 .04,.25,.04 0,-25|C k 1.4,.65,-.25 .04,.25,.04 0,-25|S k 0,.83,0 .9,.05,.05|S k .45,.55,.75 .22,.14,.2|S k -.55,.5,.75 .22,.14,.2|S k .4,.6,-.7 .22,.14,.2|S k -.55,.5,-.75 .22,.14,.2'),
  O('Helicopter', 'Medium', 'S r .2,0,0 1.15,.95,.9|S b .9,.15,.35 .6,.6,.65|C r -1.35,.2,0 .2,.7,.2 0,90|B y -2.05,.5,0 .15,.5,.08|T n -2.05,.3,.15 .35,.35,.3|C k .2,1.05,0 .09,.2,.09|B n .2,1.3,0 2,.05,.18|B n .2,1.3,0 .18,.05,2|C k .2,-1.3,.6 .08,1.1,.08 0,90|C k .2,-1.3,-.6 .08,1.1,.08 0,90|C k .7,-1,.55 .06,.32,.06|C k -.3,-1,.55 .06,.32,.06'),
  O('Submarine', 'Medium', 'S y 0,-.2,0 1.8,.85,.85|B y .1,.75,0 .6,.35,.4|C o .2,1.35,0 .09,.35,.09|C o .4,1.65,0 .09,.25,.09 0,90|T o .9,-.15,.82 .25,.25,.3|S b .9,-.15,.82 .2,.2,.08|T o .05,-.15,.86 .25,.25,.3|S b .05,-.15,.86 .2,.2,.08|T o -.8,-.15,.78 .25,.25,.3|S b -.8,-.15,.78 .2,.2,.08|S r -2,-.2,0 .15,.6,.12|S r -2,-.2,0 .15,.12,.6'),
  O('Cat', 'Medium', 'S o 0,-.6,0 .9,1,.75|S o 0,.75,0 .85,.7,.65|K o .52,1.45,0 .28,.33,.2 0,-18 m|K p .5,1.42,.14 .15,.2,.1 0,-18 m|S k .3,.85,.6 .09,.12,.07 m|S p 0,.62,.66 .1,.07,.07|S w 0,-.55,.55 .5,.6,.25|S w .45,-1.45,.4 .3,.2,.4 m|T o 1,-.9,0 .5,.5,.6'),
  O('Toilet', 'Medium', 'C w 0,-1.2,0 .55,.4,.6|D w 0,-.45,0 1,.75,1 180,0|T p 0,-.4,0 .9,.9,.6 90,0|C b 0,-.45,0 .75,.04,.75|B w 0,.45,-.95 .9,.75,.3|B p 0,1.25,-.95 .98,.1,.38|S y .55,.85,-.62 .15,.09,.09|S k .25,-.8,.85 .08,.1,.05 m|S p .48,-.98,.75 .13,.08,.05 m|C c 1.4,-.1,-.3 .35,.3,.35 0,90|B t 1.4,-.75,-.3 .06,.6,.06'),
  O('Bathtub', 'Medium', 'B w 0,-.4,0 1.6,.6,.9|B p 0,.22,0 1.75,.12,1|B b 0,.33,0 1.5,.07,.82|S y 1.3,-1.1,.6 .18,.2,.18 m|S w -.9,.55,.2 .35,.3,.35|S w -.45,.5,.4 .25,.22,.25|S w -1.25,.45,.45 .2,.18,.2|S y .65,.62,.2 .38,.28,.32|S y .85,1,.2 .23,.23,.23|K o 1.12,.97,.2 .09,.14,.09 0,-90|S k .92,1.07,.4 .04,.04,.04|C t -1.6,.75,-.4 .08,.5,.08|S t -1.35,1.25,-.4 .3,.1,.18'),
  O('Dog', 'Medium', 'S t 0,-.6,0 .85,.95,.75|S t 0,.7,0 .8,.7,.65|S d .8,.75,0 .28,.65,.2 0,25 m|S c 0,.45,.6 .42,.3,.3|S k 0,.58,.9 .15,.11,.09|S k .3,.92,.6 .09,.11,.06 m|S p 0,.23,.82 .15,.18,.06|T r 0,.08,0 .55,.55,.6 90,0|S y 0,-.1,.75 .14,.14,.08|S t .45,-1.45,.45 .32,.25,.45 m|S d -.95,-.9,-.2 .55,.18,.18 0,-40'),
  O('Koala', 'Medium', 'S n 0,-.65,0 .9,.95,.75|S n 0,.65,0 .9,.75,.7|S n .95,1.15,0 .5,.5,.25 m|S p .95,1.15,.2 .28,.28,.1 m|S k 0,.55,.72 .2,.3,.13|S k .4,.85,.64 .08,.1,.05 m|S w 0,-.65,.6 .55,.6,.2|S n .85,-.55,.3 .25,.55,.25 0,35 m|S n .5,-1.5,.4 .38,.3,.45 m'),
  O('Rainbow Cloud', 'Medium', 'T r 0,-.3,0 1.9,1.9,.7|T o 0,-.3,.05 1.4,1.4,.9|T y 0,-.3,.1 .95,.95,1.1|S w 1.65,-.55,.3 .7,.55,.55 m|S w 1.15,-.8,.55 .55,.45,.4 m|S w 2.2,-.8,.3 .5,.4,.4 m|S k 1.45,-.5,.85 .07,.09,.04 m|S k 1.9,-.5,.83 .07,.09,.04 m|B b 0,-1.45,0 2.4,.14,.6'),
  O('Penguin', 'Hard', 'S n 0,-.2,0 1,1.35,.85|S w 0,-.45,.55 .75,.95,.38|S w .3,.55,.68 .3,.32,.15 m|S k .28,.58,.82 .09,.11,.05 m|K o 0,.3,.95 .18,.22,.18 90,0|S p .52,.28,.72 .13,.08,.05 m|S n 1,-.3,0 .2,.75,.4 0,30 m|S o .45,-1.55,.4 .38,.13,.45 m|T r 0,-.05,0 .86,.86,.8 90,0|B r .45,-.45,.88 .16,.45,.07'),
  O('Car', 'Hard', 'B r 0,-.3,0 1.8,.45,.9|B r -.2,.45,0 1,.4,.82|B b .35,.5,.82 .35,.25,.06|B b -.65,.5,.82 .35,.25,.06|T k 1.1,-.8,.92 .4,.4,.7 m|T k 1.1,-.8,-.92 .4,.4,.7 m|S w 1.1,-.8,.95 .18,.18,.1 m|S y 1.8,-.2,.55 .12,.18,.2|S o -1.8,-.2,.55 .12,.14,.18|B n 1.85,-.6,0 .1,.12,.8|B n -1.85,-.6,0 .1,.12,.8|B y -.2,.95,0 .35,.1,.35'),
  O('Tractor', 'Hard', 'B g .45,-.3,0 1.1,.45,.6|B g -.65,.1,0 .65,.65,.65|B b -.65,.35,.66 .45,.3,.04|B y -.65,.95,0 .8,.1,.75|T k -.8,-.75,.75 .6,.6,.9 m|T k -.8,-.75,-.75 .6,.6,.9 m|S y -.8,-.75,.77 .28,.28,.12 m|T k 1.15,-.95,.68 .34,.34,.8|T k 1.15,-.95,-.68 .34,.34,.8|C k .9,.55,0 .11,.45,.11|S w 1,1.25,0 .22,.18,.22|S y 1.55,-.2,.35 .1,.12,.12'),
  O('Frog', 'Hard', 'S g 0,-.35,0 1.3,.95,.9|S c 0,-.6,.6 .8,.6,.4|S g .55,.65,.1 .45,.45,.4 m|S w .55,.7,.45 .27,.27,.12 m|S k .55,.7,.56 .13,.14,.06 m|S p .75,0,.83 .18,.11,.07 m|T r 0,.1,.93 .2,.12,.3|S g 1.15,-.9,.2 .5,.35,.6 0,20 m|S m .45,-1.25,.65 .35,.13,.35 m|K y 0,.9,0 .28,.25,.28'),
  O('Panda', 'Hard', 'S w 0,-.6,0 .95,1,.75|S w 0,.75,0 .9,.75,.7|S k .62,1.38,0 .3,.3,.2 m|S k .34,.85,.6 .22,.28,.13 0,30 m|S w .32,.88,.72 .07,.08,.05 m|S k 0,.55,.7 .12,.08,.07|S p .55,.5,.55 .14,.09,.05 m|S k .85,-.35,.25 .28,.6,.3 0,35 m|S k .55,-1.45,.4 .4,.32,.5 m|C g 0,-.55,.85 .09,.75,.09 0,55'),
  O('School Bus', 'Hard', 'B y 0,0,0 1.9,.8,.8|B o 0,.85,0 1.8,.1,.75|B b -1.3,.25,.8 .28,.28,.04|B b -.6,.25,.8 .28,.28,.04|B b .1,.25,.8 .28,.28,.04|B b .8,.25,.8 .28,.28,.04|B w 1.5,-.1,.8 .22,.6,.04|B k 0,-.3,.8 1.9,.06,.04|T k 1.15,-.85,.8 .34,.34,.7 m|T k 1.15,-.85,-.8 .34,.34,.7 m|S w 1.15,-.85,.83 .16,.16,.1 m|S r 1.9,-.45,.5 .08,.12,.14 m'),
  O('Elephant', 'Hard', 'S b 0,-.55,0 1.1,.95,.85|S b 0,.65,.35 .8,.75,.65|S b 1,.85,.1 .6,.75,.15 m|S p 1.02,.83,.24 .38,.52,.07 m|C b 0,.15,1 .2,.45,.2 15,0|S b 0,-.35,1.2 .23,.2,.25|S k .3,.85,.97 .08,.1,.05 m|C w .32,.2,.9 .08,.22,.08 55,0 m|C b .6,-1.4,.35 .3,.35,.3 m|S p .5,.5,.9 .13,.08,.05 m'),
  O('Unicorn', 'Hard', 'S w 0,-.6,0 .85,.9,.7|S w 0,.7,0 .78,.72,.65|S p 0,.45,.58 .48,.32,.3|K y 0,1.7,.15 .16,.5,.16 15,0|K w .48,1.35,0 .2,.35,.15 0,-20 m|S k .3,.85,.6 .09,.12,.06 m|S k .17,.45,.88 .04,.06,.03 m|S v -.55,1.2,.2 .35,.4,.3|S p -.8,.65,.1 .3,.45,.3|S m -.8,0,0 .28,.45,.28|S b -.95,-.7,-.2 .3,.55,.25 0,-25|S w .45,-1.4,.4 .3,.25,.4 m'),
  O('Train', 'Hard', 'C r .5,-.1,0 .65,.9,.65 0,90|B b -.85,.15,0 .6,.85,.7|B c -.85,.4,.72 .32,.3,.04|B y -.85,1.1,0 .75,.12,.85|C k 1,.75,0 .2,.35,.2|T y 1,1.1,0 .22,.22,.6 90,0|S y .2,.6,0 .28,.25,.28|S c 1.45,-.1,0 .15,.55,.55|K n 1.75,-.75,0 .4,.35,.6 0,-90|S k -.8,-.85,.7 .42,.42,.15 m|S k .5,-.9,.65 .35,.35,.15|S k 1.2,-.9,.65 .35,.35,.15|S y 1.55,.15,.35 .12,.12,.12|S w 1.1,1.6,0 .32,.25,.28|S w .7,2,0 .42,.3,.35'),
  O('Owl', 'Hard', 'S v 0,-.2,0 1.1,1.25,.85|S c 0,-.6,.65 .65,.7,.3|S w .42,.5,.7 .4,.4,.18 m|S y .42,.5,.86 .22,.22,.08 m|S k .42,.5,.94 .11,.11,.05 m|K o 0,.15,.95 .17,.25,.15 180,0|K v .7,1.1,0 .3,.4,.2 0,-30 m|S n 1.1,-.25,0 .25,.75,.5 0,15 m|S o .4,-1.45,.45 .3,.13,.3 m|C d 0,-1.65,0 .17,1.5,.17 0,90|S g 1.4,-1.5,0 .35,.12,.22 0,30'),
  O('Octopus', 'Hard', 'S p 0,.6,0 1.05,1,1|S p .9,-.5,.3 .28,.75,.28 0,45 m|S v .45,-.75,.7 .26,.75,.26 -20,20 m|S p .85,-.55,-.5 .28,.75,.28 25,40 m|S v 1.6,-1,.3 .24,.24,.24 m|S p .7,-1.4,.9 .22,.22,.22 m|S w .38,.65,.9 .24,.28,.14 m|S k .38,.63,1.04 .11,.14,.06 m|T r 0,.15,.97 .16,.16,.5 0,0|S y 0,1.65,0 .25,.18,.25'),
  O('Castle', 'Hard', 'B c 0,-.5,0 1,.75,.7|C w 1.35,-.2,0 .45,1.05,.45 m|K r 1.35,1.3,0 .6,.45,.6 m|C w 0,.55,0 .4,.5,.4|K n 0,1.5,0 .55,.45,.55|B c .65,.4,.55 .17,.17,.15 m|B c 0,.4,.55 .17,.17,.15|B d 0,-.85,.72 .3,.4,.07|T t 0,-.45,.72 .3,.3,.3|B b 1.35,.2,.45 .13,.2,.05 m|C d 0,2.2,0 .04,.3,.04|B y .25,2.35,0 .23,.14,.03|B g 0,-1.35,0 2,.1,1.1'),
  O('Bunny', 'Hard', 'S c 0,-.7,0 .9,.95,.75|S c 0,.55,0 .72,.65,.62|S c .35,1.65,0 .22,.7,.16 0,-12 m|S p .35,1.65,.13 .11,.52,.06 0,-12 m|S k .27,.68,.57 .08,.11,.06 m|S p 0,.45,.63 .11,.08,.07|S p .42,.38,.53 .14,.09,.05 m|S c .85,-.5,.35 .22,.5,.22 0,35 m|S w .5,-1.55,.45 .35,.22,.5 m|S w 0,-.9,-.8 .3,.3,.3|K o 0,-.55,.9 .2,.5,.2 180,0|S g 0,0,.9 .12,.18,.1'),
  O('Ice Cream Truck', 'Hard', 'B m -.4,0,0 1.4,.85,.85|B p 1.45,-.3,0 .55,.55,.83|B w -.4,.9,0 1.45,.12,.9|B b 1.55,-.05,.82 .28,.22,.05|B c -.55,.1,.84 .8,.42,.05|B r -.55,.6,.98 .9,.07,.2|T k 1.3,-.9,.85 .32,.32,.7 m|T k 1.3,-.9,-.85 .32,.32,.7 m|S w 1.3,-.9,.88 .15,.15,.1 m|K t -.4,1.35,0 .3,.38,.3 180,0|S p -.4,1.85,0 .38,.32,.38|S w -.4,2.2,0 .28,.25,.28|S r -.4,2.48,0 .11,.11,.11|S y 1.98,-.45,.5 .08,.13,.15|S w -.85,.1,.9 .16,.16,.05|S y -.3,.1,.9 .16,.16,.05'),
  O('Bear', 'Hard', 'S t 0,-.6,0 .95,1,.75|S t 0,.75,0 .85,.75,.7|S t .65,1.35,0 .32,.32,.2 m|S c .65,1.35,.14 .18,.18,.09 m|S c 0,.55,.6 .38,.28,.25|S k 0,.66,.86 .13,.09,.07 m|S k .3,.92,.62 .09,.09,.07 m|S c 0,-.6,.6 .55,.6,.22|S t .95,-.4,.15 .28,.6,.28 0,35 m|S t .55,-1.5,.35 .42,.32,.55 m|S c .55,-1.5,.86 .24,.2,.07 m|T r 0,.08,0 .62,.62,.7 90,0|S r .22,.02,.75 .28,.2,.14 0,20 m'),
  O('Robot', 'Hard', 'B b 0,-.45,0 .8,.8,.6|B m 0,.9,0 .7,.5,.55|S w .28,1,.55 .2,.2,.1 m|S k .28,1,.65 .09,.09,.05 m|B r 0,.65,.56 .28,.06,.04|C n 0,1.55,0 .05,.2,.05|S r 0,1.82,0 .16,.16,.16|S n .8,.9,0 .14,.22,.22 m|C n 1.05,-.4,0 .16,.6,.16 0,25 m|S y 1.3,-1.05,0 .24,.24,.24 m|B n .38,-1.5,.1 .27,.3,.35 m|B y 0,-.35,.61 .4,.3,.05|S r -.18,-.3,.68 .09,.09,.05|S g .18,-.3,.68 .09,.09,.05'),
]

export type ObjectPieceDesc = {
  meshIndex: number
  partIndex: number
  rawShape: HtmlShape
  colorCode: ColorCode
  colorHex: string
  layer: 0 | 1
  total: 1 | 2
  pos: [number, number, number]
  scale: [number, number, number]
  rot: [number, number, number]
  maxScale: number
  outerMeshIndex?: number
}

export function describeObjectPieces(def: YarnObjectDef): ObjectPieceDesc[] {
  const pieces: ObjectPieceDesc[] = []
  def.parts.forEach((rawPart, partIndex) => {
    const tokens = rawPart.trim().split(/\s+/)
    const rawShape = tokens[0] as HtmlShape
    const col = tokens[1] as ColorCode
    const [x, y, z] = tokens[2].split(',').map(Number)
    const [sx, sy, sz] = tokens[3].split(',').map(Number)
    const rest = tokens.slice(4)
    const rotToken = rest.find(item => item.includes(','))
    const [rxDeg, rzDeg] = rotToken ? rotToken.split(',').map(Number) : [0, 0]
    const mirrored = rest.includes('m')
    const sides = mirrored ? [1, -1] : [1]
    const maxScale = Math.max(sx, sy, sz)
    const twoLayers = maxScale >= 0.35

    for (const side of sides) {
      const rx = (rxDeg * Math.PI) / 180
      const rz = (rzDeg * side * Math.PI) / 180
      const outerMeshIndex = pieces.length
      const fInner = rawShape === 'T' ? 1 : 0.84
      pieces.push({
        meshIndex: outerMeshIndex,
        partIndex,
        rawShape,
        colorCode: col,
        colorHex: COLORS[col],
        layer: 0,
        total: twoLayers ? 2 : 1,
        pos: [x * side, y, z],
        scale: [sx, sy, sz],
        rot: [rx, 0, rz],
        maxScale,
      })
      if (twoLayers) {
        const innerCol = INNER[col]
        pieces.push({
          meshIndex: pieces.length,
          partIndex,
          rawShape,
          colorCode: innerCol,
          colorHex: COLORS[innerCol],
          layer: 1,
          total: 2,
          pos: [x * side, y, z],
          scale: [sx * fInner, sy * fInner, sz * fInner],
          rot: [rx, 0, rz],
          maxScale: maxScale * fInner,
          outerMeshIndex,
        })
      }
    }
  })
  return pieces
}

export type CuttableUniform = { value: number }

export type YarnMeshUserData = {
  meshIndex: number
  partIndex: number
  color: ColorCode
  colorHex: string
  layer: 0 | 1
  pulls: number
  total: number
  cutTop: CuttableUniform
  cutBot: CuttableUniform
  lastHitH?: number
  partScale: number
  busy?: boolean
  holding?: boolean
  outer?: Mesh
  strandIds?: string[]
}

export type YarnHoldSession = {
  release: (restore: boolean) => void
}

export type YarnPullReport = {
  mesh: Mesh
  meshIndex: number
  colorCode: ColorCode
  colorHex: string
  layer: 0 | 1
  halfIndex: number
  remainingPulls: number
  total: number
  removed: boolean
}

type ThreeMod = typeof ThreeNamespace

let sharedSoftBoxGeo: ThreeNamespace.BufferGeometry | null = null
const sharedUnitGeos = new Map<string, ThreeNamespace.BufferGeometry>()
let fuzzMapTex: Texture | null = null
let strandTwistTex: Texture | null = null

export function strandTwistTexture(THREE: ThreeMod): Texture {
  if (strandTwistTex) return strandTwistTex
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const g = c.getContext('2d')!
  g.fillStyle = '#8b8b8b'
  g.fillRect(0, 0, 64, 64)
  g.lineCap = 'round'
  for (let offset = -64; offset <= 128; offset += 16) {
    for (const [w, col] of [[10, '#a8a8a8'], [6, '#dcdcdc'], [2, '#ffffff']] as const) {
      g.strokeStyle = col
      g.lineWidth = w
      g.beginPath()
      g.moveTo(offset, 0)
      g.lineTo(offset + 64, 64)
      g.stroke()
    }
  }
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 4
  strandTwistTex = t
  return t
}

export function knitTexture(THREE: ThreeMod): Texture {
  const c = document.createElement('canvas')
  c.width = 128
  // Exact 6 * 22 = 132 height eliminates vertical repeat seams while preserving pitch.
  c.height = 132
  const g = c.getContext('2d')!
  g.fillStyle = '#999999'
  g.fillRect(0, 0, c.width, c.height)
  g.lineCap = 'round'
  for (let x = 0; x < 128; x += 32) {
    for (let y = -22; y <= 154; y += 22) {
      for (const [w, col] of [[14, '#bbbbbb'], [9, '#e4e4e4'], [2, '#ffffff']] as const) {
        g.strokeStyle = col
        g.lineWidth = w
        for (const [a, b] of [[x + 7, x + 14], [x + 25, x + 18]] as const) {
          g.beginPath()
          g.moveTo(a, y)
          g.quadraticCurveTo(a, y + 14, b, y + 22)
          g.stroke()
        }
      }
    }
  }
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 4
  return t
}

export function fuzzTexture(THREE: ThreeMod): Texture {
  if (fuzzMapTex) return fuzzMapTex
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')!
  g.fillStyle = '#000000'
  g.fillRect(0, 0, 256, 256)
  g.strokeStyle = '#ffffff'
  g.lineWidth = 1
  // Deterministic soft micro-fibres
  let seed = 1337
  const rand = () => {
    seed = (seed * 16807) % 2147483647
    return (seed - 1) / 2147483646
  }
  for (let i = 0; i < 2600; i++) {
    const x = rand() * 256
    const y = rand() * 256
    g.beginPath()
    g.moveTo(x, y)
    g.lineTo(x + rand() * 8 - 4, y + rand() * 8 - 4)
    g.stroke()
  }
  fuzzMapTex = new THREE.CanvasTexture(c)
  fuzzMapTex.wrapS = fuzzMapTex.wrapT = THREE.RepeatWrapping
  fuzzMapTex.repeat.set(3, 2)
  return fuzzMapTex
}

function getGeometry(THREE: ThreeMod, s: HtmlShape, isInnerTorus = false): ThreeNamespace.BufferGeometry {
  if (s === 'T' && isInnerTorus) {
    const k = 'T-inner'
    if (!sharedUnitGeos.has(k)) {
      const geo = new THREE.TorusGeometry(1, 0.19, 20, 56)
      geo.computeBoundingBox()
      sharedUnitGeos.set(k, geo)
    }
    return sharedUnitGeos.get(k)!
  }
  if (!sharedUnitGeos.has(s)) {
    let geo: ThreeNamespace.BufferGeometry
    if (s === 'S') {
      geo = new THREE.SphereGeometry(1, 48, 32)
    } else if (s === 'D') {
      geo = new THREE.SphereGeometry(1, 48, 24, 0, Math.PI * 2, 0, Math.PI / 1.9)
    } else if (s === 'C') {
      geo = new THREE.CylinderGeometry(1, 1, 2, 48)
    } else if (s === 'K') {
      geo = new THREE.ConeGeometry(1, 2, 48)
    } else if (s === 'T') {
      geo = new THREE.TorusGeometry(1, 0.28, 20, 56)
    } else {
      if (!sharedSoftBoxGeo) {
        const box = new THREE.BoxGeometry(2, 2, 2, 12, 12, 12)
        const p = box.attributes.position
        const v = new THREE.Vector3()
        for (let i = 0; i < p.count; i++) {
          v.fromBufferAttribute(p, i)
          const k = Math.pow(v.x ** 8 + v.y ** 8 + v.z ** 8, -1 / 8)
          p.setXYZ(i, v.x * k, v.y * k, v.z * k)
        }
        box.computeVertexNormals()
        sharedSoftBoxGeo = box
      }
      geo = sharedSoftBoxGeo
    }
    geo.computeBoundingBox()
    sharedUnitGeos.set(s, geo)
  }
  return sharedUnitGeos.get(s)!
}

// Hides everything above uCutTop or below uCutBot so yarn can unravel from either end.
export function cuttable(
  material: ThreeNamespace.Material,
  cutTop: CuttableUniform,
  cutBot: CuttableUniform,
  min: number,
  span: number,
  cacheKey: string,
) {
  material.side = 2 // THREE.DoubleSide
  material.customProgramCacheKey = () => `${cacheKey}-bi`
  material.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, {
      uCutTop: cutTop,
      uCutBot: cutBot,
      uMin: { value: min },
      uSpan: { value: Math.max(0.001, span) },
    })
    sh.vertexShader = 'uniform float uMin, uSpan; varying float vH;\n' + sh.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n vH = (position.y - uMin) / uSpan;',
    )
    sh.fragmentShader = 'uniform float uCutTop, uCutBot; varying float vH;\n' + sh.fragmentShader.replace(
      'void main() {',
      'void main() { if (vH > uCutTop || vH < uCutBot) discard;',
    )
  }
}

export type RaycastHitLike = {
  object: Object3D
  point: ThreeNamespace.Vector3
}

export function pickSide(u: YarnMeshUserData, preferred?: 'top' | 'bottom'): 'top' | 'bottom' {
  if (u.total <= 1) return preferred ?? ((u.lastHitH ?? 0.75) < 0.5 ? 'bottom' : 'top')
  const hasTop = u.cutTop.value > 0.55
  const hasBot = u.cutBot.value < 0.45
  if (hasTop && hasBot) return preferred ?? ((u.lastHitH ?? 0.75) < 0.5 ? 'bottom' : 'top')
  return hasTop ? 'top' : 'bottom'
}

// Smoothly makes the touched outer half invisible while holding so the actual
// knitted inner yarn underneath is clearly revealed until the player lets go.
export function startHoldReveal(mesh: Mesh, side: 'top' | 'bottom'): YarnHoldSession | null {
  const u = mesh.userData as YarnMeshUserData
  if (!u?.cutTop || !u?.cutBot || u.busy || u.pulls <= 0) return null
  u.holding = true
  const startTop = u.cutTop.value
  const startBot = u.cutBot.value
  const uniform = side === 'top' ? u.cutTop : u.cutBot
  const from = side === 'top' ? Math.min(1, startTop) : Math.max(0, startBot)
  const target = u.total >= 2 ? 0.5 : (side === 'top' ? 0.1 : 0.9)

  let raf = 0
  let cancelled = false
  const t0 = performance.now()
  const dur = 220

  const stepReveal = (now: number) => {
    if (cancelled) return
    const p = Math.min(1, Math.max(0, (now - t0) / dur))
    const ease = 1 - Math.pow(1 - p, 2)
    uniform.value = from + (target - from) * ease
    if (p < 1) raf = requestAnimationFrame(stepReveal)
  }
  raf = requestAnimationFrame(stepReveal)

  return {
    release: (restore: boolean) => {
      if (cancelled) return
      cancelled = true
      if (raf) cancelAnimationFrame(raf)
      if (!restore) {
        u.holding = false
        return
      }
      const curTop = u.cutTop.value
      const curBot = u.cutBot.value
      const rt0 = performance.now()
      const rdur = 160
      const stepRestore = (now: number) => {
        if (u.busy) {
          u.holding = false
          return
        }
        const p = Math.min(1, Math.max(0, (now - rt0) / rdur))
        const ease = 1 - Math.pow(1 - p, 2)
        u.cutTop.value = curTop + (startTop - curTop) * ease
        u.cutBot.value = curBot + (startBot - curBot) * ease
        if (p < 1) {
          requestAnimationFrame(stepRestore)
        } else {
          u.cutTop.value = startTop
          u.cutBot.value = startBot
          u.holding = false
        }
      }
      requestAnimationFrame(stepRestore)
    },
  }
}

// Pass raycast hits (nearest first). Unravelled areas are invisible, so they are
// skipped and the tap reaches the layer you can actually see.
export function pickYarn(hits: RaycastHitLike[]): Mesh | null {
  for (const { object: m, point } of hits) {
    const u = m.userData as Partial<YarnMeshUserData> | undefined
    if (!u?.cutTop || !u?.cutBot || !m.visible) continue
    const mesh = m as Mesh
    if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox()
    const { min, max } = mesh.geometry.boundingBox!
    const span = Math.max(0.0001, max.y - min.y)
    const h = (mesh.worldToLocal(point.clone()).y - min.y) / span
    if (h <= u.cutTop.value && h >= u.cutBot.value) {
      u.lastHitH = Math.max(0, Math.min(1, h))
      return (u.pulls ?? 0) > 0 && !u.busy ? mesh : null
    }
  }
  return null
}

// Unravels one section/half of the mesh cleanly from whichever side was touched
// while a scaled yarn strand trails to `getTargetLocalPoint` (in group space).
export function pullYarn(
  THREE: ThreeMod,
  mesh: Mesh,
  onDone?: (report: YarnPullReport) => void,
  getTargetLocalPoint?: () => ThreeNamespace.Vector3 | null,
  forcedSide?: 'top' | 'bottom',
): boolean {
  const u = mesh.userData as YarnMeshUserData
  if (!u?.cutTop || !u?.cutBot || u.busy || u.pulls <= 0) return false
  u.busy = true
  const side = pickSide(u, forcedSide)
  const halfIndex = u.total >= 2 ? (side === 'bottom' ? 0 : 1) : 0
  u.pulls -= 1
  const targetUniform = side === 'top' ? u.cutTop : u.cutBot
  const from = side === 'top' ? Math.min(1, u.cutTop.value) : Math.max(0, u.cutBot.value)
  const to = u.total >= 2 ? 0.5 : (side === 'top' ? -0.02 : 1.02)
  const removed = u.pulls === 0
  if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox()
  const { min, max } = mesh.geometry.boundingBox!
  const group = mesh.parent
  if (!group) {
    targetUniform.value = to
    if (removed) mesh.visible = false
    u.busy = false
    onDone?.({
      mesh,
      meshIndex: u.meshIndex,
      colorCode: u.color,
      colorHex: COLORS[u.color],
      layer: u.layer,
      halfIndex,
      remainingPulls: u.pulls,
      total: u.total,
      removed,
    })
    return removed
  }

  // Scale trailing strand thickness proportionally so tiny details (eyes, seeds, trim)
  // pull delicate thinner yarn while chunky bodies pull full-weight yarn.
  const strandRadius = Math.max(0.018, Math.min(0.056, (u.partScale ?? 0.85) * 0.068))
  const strandMap = strandTwistTexture(THREE).clone()
  strandMap.needsUpdate = true
  strandMap.repeat.set(18, 2)
  const strandMat = new THREE.MeshStandardMaterial({
    color: COLORS[u.color],
    map: strandMap,
    bumpMap: strandMap,
    bumpScale: strandRadius * 1.45,
    roughness: 0.94,
    metalness: 0,
  })
  const strand = new THREE.Mesh(new THREE.BufferGeometry(), strandMat)
  strand.castShadow = true
  strand.raycast = () => null
  group.add(strand)

  const duration = 900
  const start = performance.now()
  const vHelper = new THREE.Vector3()
  const step = (now: number) => {
    const t = Math.min(1, Math.max(0, (now - start) / duration))
    strandMap.offset.x = -t * 4.2
    targetUniform.value = from + (to - from) * t
    const cutVal = Math.max(0, Math.min(1, targetUniform.value))
    const h = min.y + (max.y - min.y) * cutVal
    const isSphere = (mesh.geometry as ThreeNamespace.BufferGeometry & { type?: string }).type === 'SphereGeometry'
    const round = isSphere ? Math.sqrt(Math.max(0.05, 1 - h * h)) : 1
    const a = (side === 'bottom' ? -1 : 1) * t * Math.PI * 10
    mesh.updateMatrix()
    const p = vHelper
      .set(Math.cos(a) * max.x * round, h, Math.sin(a) * max.z * round)
      .applyMatrix4(mesh.matrix)
      .clone()
    const targetEnd = getTargetLocalPoint?.()
    const end = targetEnd ?? p.clone().add(new THREE.Vector3(1.6, 2.4, 1))
    const mid = p.clone().lerp(end, 0.45)
    mid.x += Math.sin(t * 22) * (strandRadius * 3.8)
    mid.y += Math.sin(t * Math.PI) * 0.32
    const CurveCtor = (THREE as unknown as {
      CatmullRomCurve3: new (points: ThreeNamespace.Vector3[]) => YarnTubeCurve
    }).CatmullRomCurve3
    strand.geometry.dispose()
    strand.geometry = new THREE.TubeGeometry(new CurveCtor([p, mid, end]), 40, strandRadius, 10)
    if (t < 1 && group.parent) {
      requestAnimationFrame(step)
      return
    }
    group.remove(strand)
    strand.geometry.dispose()
    strandMap.dispose()
    strandMat.dispose()
    if (removed) mesh.visible = false
    u.busy = false
    onDone?.({
      mesh,
      meshIndex: u.meshIndex,
      colorCode: u.color,
      colorHex: COLORS[u.color],
      layer: u.layer,
      halfIndex,
      remainingPulls: u.pulls,
      total: u.total,
      removed,
    })
  }
  requestAnimationFrame(step)
  return removed
}

export function buildObject(THREE: ThreeMod, def: YarnObjectDef, knit: Texture) {
  const group = new THREE.Group()
  let meshIndex = 0
  def.parts.forEach((part, partIndex) => {
    const tokens = part.trim().split(/\s+/)
    const shape = tokens[0] as HtmlShape
    const col = tokens[1] as ColorCode
    const pos = tokens[2]
    const scale = tokens[3]
    const rest = tokens.slice(4)
    const [x, y, z] = pos.split(',').map(Number)
    const [sx, sy, sz] = scale.split(',').map(Number)
    const rot = rest.find(r => r.includes(','))
    const [rx, rz] = rot ? rot.split(',').map(Number) : [0, 0]
    const sides = rest.includes('m') ? [1, -1] : [1]
    const maxScale = Math.max(sx, sy, sz)
    const twoLayers = maxScale >= 0.35

    for (const side of sides) {
      const add = (colour: ColorCode, k: number, layer: 0 | 1, outerMesh?: Mesh): Mesh => {
        const myIndex = meshIndex++
        const partScale = maxScale * (shape === 'T' ? 1 : k)
        const isTinyDetail = partScale < 0.28
        const isSmallDetail = partScale < 0.45
        const map = knit.clone()
        map.needsUpdate = true
        map.repeat.set(
          isTinyDetail
            ? Math.max(3, Math.round(partScale * 14))
            : Math.max(2, Math.round(Math.max(sx, sz) * 6)),
          isTinyDetail
            ? Math.max(2, Math.round(partScale * 10))
            : Math.max(1, Math.round(Math.max(sy, 0.3) * 4)),
        )
        const geo = getGeometry(THREE, shape, shape === 'T' && layer === 1)
        const mat = new THREE.MeshStandardMaterial({
          color: COLORS[colour],
          map,
          bumpMap: map,
          bumpScale: isTinyDetail ? 0.024 : isSmallDetail ? 0.038 : 0.055,
          roughness: 0.96,
          metalness: 0,
        })
        const mesh = new THREE.Mesh(geo, mat)
        mesh.position.set(x * side, y, z)
        const f = shape === 'T' ? 1 : k
        mesh.scale.set(sx * f, sy * f, sz * f)
        mesh.rotation.set((rx * Math.PI) / 180, 0, (rz * side * Math.PI) / 180)
        mesh.castShadow = layer === 0
        mesh.receiveShadow = true
        mesh.renderOrder = layer === 0 ? 2 : 1
        const { min, max } = geo.boundingBox!
        const cutTop: CuttableUniform = { value: 1.01 }
        const cutBot: CuttableUniform = { value: -0.01 }
        const total = twoLayers ? 2 : 1
        const userData: YarnMeshUserData = {
          meshIndex: myIndex,
          partIndex,
          color: colour,
          colorHex: COLORS[colour],
          layer,
          pulls: total,
          total,
          cutTop,
          cutBot,
          partScale,
          outer: outerMesh,
        }
        mesh.userData = userData
        cuttable(mat, cutTop, cutBot, min.y, max.y - min.y, `mesh-${layer}`)

        const fuzzMat = new THREE.MeshBasicMaterial({
          color: COLORS[colour],
          alphaMap: fuzzTexture(THREE),
          transparent: true,
          opacity: isTinyDetail ? 0.24 : 0.42,
          depthWrite: false,
        })
        cuttable(fuzzMat, cutTop, cutBot, min.y, max.y - min.y, `fuzz-${layer}`)
        const fuzz = new THREE.Mesh(geo, fuzzMat)
        fuzz.scale.setScalar(1.03)
        fuzz.raycast = () => null
        fuzz.renderOrder = layer === 0 ? 3 : 1
        mesh.add(fuzz)
        group.add(mesh)
        return mesh
      }

      const outer = add(col, 1, 0)
      if (twoLayers) {
        add(INNER[col], 0.84, 1, outer)
      }
    }
  })
  return group
}
