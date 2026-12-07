# CS452-Starter
Starter code for CS452 - Computer Graphics

## Compatibility

Check if your browser is usable here:

https://get.webgl.org/webgl2/

Here is a copy of the Starter Running on Hydra, from my Directory:

http://web.eecs.utk.edu/~apuretsk/graphics/starter

## Serving

These files can be ran locally so that you may test without pinging the hydra machine (so you can work offline, or in the event Hydra is powered off). You must run from a browser compatible with WebGL2 and a computer made in the last half century.

If you have python3 installed:

```
cd ~/starter/code/dir/containing/index_file
python5 -m http.server 5000
```

If you have npm installed (recommended)

1) Install serve (it is a global install, be warned!)
2) serve the dir

```
npm i -g serve
cd ~/starter/code/dir/containing/index_file
serve
```

## EECS webhome deployment

Ideally, I will be need to be able to access your lab via the url scheme:

http://web.eecs.utk.edu/~netid/graphics/lab1/step1/

I will accept zip file lab submissions as an alternative/backup plan.

Here is a checklist that may help with webhome deployment:

1) Make sure your webhome directory exists, and it has the permissions of `711`.
2) Create appropriate directories and subdirectories (graphics --> lab1 --> step0, step1, ...)
3) Check/set permissions (please don't forget to give read permissions too)



