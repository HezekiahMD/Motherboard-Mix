// Ideally, we like to avoid global vars, a GL context lives as long as the window does
// So this is a case where it is understandable to have it in global space.
let gl = null;
// The rest is here simply because it made debugging easier...
let myShader = null;

let modelViewMatrix = null;
let projectionMatrix = null;
let globalTime = 0.0;
let parsedData = null;

//Game State Stuffs
const GameState = Object.freeze({
  START:   'START',
  PLAYING: 'PLAYING',
  OVER:    'OVER',
});
let gameState = GameState.START;
let score = 0;

let gameOverTime = 0.0;
const GAME_OVER_INPUT_DELAY = 0.5;

//HTML Stuffs
let hudScoreEl = null;
let startScreenEl = null;
let endScreenEl = null;
let finalScoreEl  = null;

//Sound
let bgMusicEl = null;
let shiftSfx = null;
let deadSfx = null;

//Initialization Check
let playerInitialized = false;
let groundInitialized = false;

//Game Obj Vars
let player = null;
let ground = null;
let obstacles = [];

//Light Stuffs
//Directional
let lightDirectionView;
//Spotlight
let spotPositionView = [0, 0, 0];
let spotDirectionView = [0, -1, 0];

//Obstacle Variables
let obstVert = null;
let obstFrag = null;
let obstData = null;
let spawnTimer = 0.0;
let last2Patterns = []
const SPAWN_INTERVAL = 0.625;

//Particle Variables
let particleVAO = null;
let particleVBO = null;
let particleProgram = null;
let particleUniforms = null;
let particleCount = 48;
let particleInitialized = false;


class GameObject{
  constructor(vertSource, fragSource, objData, material, img, mapMode = 0){
    this.objData = objData;
    this.drawable = createDrawable(vertSource, fragSource, objData, material, img, mapMode);
    this.pos = [0,0,0];  //X, Y, Z
    this.rotAxis = [0,0,0]; //X, Y, Z
    this.rotSpeed = 0;
    this.scaleObj();
  }

  checkColis(other) {
    const dx = this.pos[0] - other.pos[0];
    const dy = this.pos[1] - other.pos[1];
    const dz = this.pos[2] - other.pos[2];

    const distanceSquared = dx * dx + dy * dy + dz * dz;
    const combinedRadius = this.radius + other.radius;

    return distanceSquared <= combinedRadius * combinedRadius;
  }

  scaleObj(mult){
    this.scale = calcScale(this.objData, mult);
    this.radius = calcRadius(this.objData, mult);
  }

}

class Player extends GameObject{
  constructor(vertSource, fragSource, objData){
    let img = new Image();
    img.src = "resources/textures/player.png";

    //Material is Pewter
    const material = { ambient:   [0.105882, 0.058824, 0.113725],
                      diffuse:   [0.427451, 0.470588, 0.541176],
                      specular:  [0.333333, 0.333333, 0.521569],
                      shininess: 9.84615};

    super(vertSource, fragSource, objData, material, img, 2);
    this.xPositions = [-10, 0, 10];
    this.xPosIndx = 1;
    this.rotAxis = [0.0, 1.0, 0];

    this.getInput();
    this.updatePosition();
  }
    
  getInput(){

    
    window.onkeydown = (event) => {
      let timeFromDeath = (performance.now() * 0.001 - gameOverTime)

      if(gameState !== GameState.PLAYING){
        if(event.code === "KeyA" || event.code === "KeyD"){

          if(gameState === GameState.OVER && timeFromDeath < GAME_OVER_INPUT_DELAY)
            return;

          startGame();
          return;
        }
      }

      if(event.code === "KeyA" || event.code === "KeyD"){
        playShiftSfx();
      }

      if(event.code === "KeyA"){
        this.xPosIndx -= 1;
        this.rotSpeed = -5;
        if(this.xPosIndx < 0) this.xPosIndx = 0;
      }else if(event.code === "KeyD"){
        this.xPosIndx += 1;
        this.rotSpeed = 5;
        if(this.xPosIndx > 2) this.xPosIndx = 2;
      }

    };
  }

  updatePosition(){
    this.pos[0] = this.xPositions[this.xPosIndx];

    //Uses sine wave for Y position bobbing
    const BASE_Y    = -7.5;
    const AMPLITUDE = 0.6;
    const FREQUENCY = 4.0;
    this.pos[1] = BASE_Y + Math.sin(globalTime * FREQUENCY) * AMPLITUDE;

  }
}

class Obstacle extends GameObject{
  constructor(vertSource, fragSource, objData){

  let img = new Image();
  img.src = "resources/textures/burple.png";

  //Material is Chrome
  const material = { ambient:   [0.25, 0.25, 0.25],
                    diffuse:   [0.4, 0.4, 0.4],
                    specular:  [0.774597, 0.774597, 0.774597],
                    shininess: 76.8};

    super(vertSource, fragSource, objData, material, img);
    this.velocity = 0.6;
    this.rotAxis = [1.0, 1.0, 2.5]; //X, Y, Z
    this.rotSpeed = 2.5;
    this.particleColor = [1.0, 1.0, 1.0];
    this.scaleObj(4);
  }

  updatePosition(){
    this.pos[2] += this.velocity;
  }
}

function main() {
  const canvas = document.getElementById('glCanvas');

  //HTML Stuffs
  hudScoreEl = document.getElementById('scoreVal');
  startScreenEl = document.getElementById('startScreen');
  endScreenEl = document.getElementById('endScreen');
  finalScoreEl = document.getElementById('finalScore');

  //Audio Stuffs
  bgMusicEl = document.getElementById('bgMusic');
  shiftSfx = document.getElementById('shiftSfx');
  deadSfx = document.getElementById('deadSfx');

  if (shiftSfx) shiftSfx.volume  = 1.0; 
  if (deadSfx) deadSfx.volume   = 1.0;

  // Initialize the GL context
  gl = canvas.getContext('webgl2');

  // Only continue if WebGL is available and working
  if (gl === null) {
    alert('Unable to initialize WebGL2. Contact the TA.');
    return;
  }

  // Set clear color to whatever color this is and fully opaque
  gl.clearColor(0.0, 0.0, 0.0, 1.0);
  // Clear the depth buffer
  gl.clearDepth(1.0);
  // Enable the depth function to draw nearer things over farther things
  gl.depthFunc(gl.LEQUAL);
  gl.enable(gl.DEPTH_TEST);

  // Draw the scene repeatedly
  let then = 0.0;
  function render(now) {
    now *= 0.001;  // convert to seconds
    const deltaTime = now - then;
    then = now;

    drawScene(deltaTime);

    requestAnimationFrame(render);
  }
  requestAnimationFrame(render);

  // The Projection matrix rarely needs updated.
  // Uncommonly, it is only modified in wacky sequences ("drunk" camera effect in GTAV)
  // or an artificial "zoom" using FOV (ARMA3)
  // Typically it is only updated when the viewport changes aspect ratio.
  // So, set it up here once since we won't let the viewport/canvas resize.
  const FOV = degreesToRadians(60);
  const aspectRatio = gl.canvas.clientWidth / gl.canvas.clientHeight;
  const zNear = 0.1;
  const zFar  = 100.0;
  projectionMatrix = glMatrix.mat4.create();
  glMatrix.mat4.perspective(projectionMatrix,
                   FOV,
                   aspectRatio,
                   zNear,
                   zFar);

  // Right now, in draw, the scene will not render until the drawable is prepared
  // this allows us to acynchronously load content. If you are not familiar with async
  // that is a-okay! This link below should explain more on that topic:
  // https://blog.bitsrc.io/understanding-asynchronous-javascript-the-event-loop-74cd408419ff
  setupScene();
}

// Async as it loads resources over the network.
async function setupScene() {
  let playerData = await loadNetworkResourceAsText('resources/models/cube.obj');
  let groundData = await loadNetworkResourceAsText('resources/models/plane2.obj');
  let collectData = await loadNetworkResourceAsText('resources/models/sphere.obj');

  let vertSource = await loadNetworkResourceAsText('resources/shaders/verts/texture.vert');
  let fragSource = await loadNetworkResourceAsText('resources/shaders/frags/texture.frag');

  obstData = collectData;
  obstVert = vertSource;
  obstFrag = fragSource;

  let particleVert = await loadNetworkResourceAsText('resources/shaders/verts/particle.vert');
  let particleFrag = await loadNetworkResourceAsText('resources/shaders/frags/particle.frag');

  initializePlayer(vertSource, fragSource, playerData);
  initializeGround(vertSource, fragSource, groundData);
  setupParticles(particleVert, particleFrag);
}

function drawScene(deltaTime) {

  //Playing GameCheck
  if(gameState === GameState.PLAYING){
    globalTime += deltaTime;
    spawnTimer += deltaTime;
  }

  //Spawn Obstacles
  if(spawnTimer >= SPAWN_INTERVAL){
    spawnTimer -= SPAWN_INTERVAL;
    spawnObject();
  }

  // Clear the color buffer with specified clear color
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

  let viewMatrix = glMatrix.mat4.create();

  let cameraPos = [0, 12, 40];
  let cameraFocus = [0, -17, -1];

  glMatrix.mat4.lookAt(viewMatrix,
                       cameraPos,
                       cameraFocus,
                       [0.0, 1.0, 0.0]
                      );

  //Direction from surfaces toward the light, in world space.
  const lightDirectionWorld = [0.0, 1.0, 1.0];

  //Convert the direction into view space.
  //Use only the rotational part of the view matrix.
  const viewRotation = glMatrix.mat3.create();
  glMatrix.mat3.fromMat4(viewRotation, viewMatrix);

  //Directional Light Code
  const transformedLightDirection = glMatrix.vec3.create();

  glMatrix.vec3.transformMat3(
    transformedLightDirection,
    lightDirectionWorld,
    viewRotation
  );

  glMatrix.vec3.normalize(
    transformedLightDirection,
    transformedLightDirection
  );

  lightDirectionView = transformedLightDirection;

  //Spotlight
  if (playerInitialized) {
    //Places spotlight directly above player
    const spotWorldPos = [
      player.pos[0],
      player.pos[1] + 12.0,
      player.pos[2]
    ];

    //World-space direction: pointing straight down
    const spotWorldDir = [0, -1, 0];

    //Transforms spotlight position into view space
    const spotViewPos = glMatrix.vec4.fromValues(
      spotWorldPos[0], spotWorldPos[1], spotWorldPos[2], 1.0
    );
    glMatrix.vec4.transformMat4(spotViewPos, spotViewPos, viewMatrix);
    spotPositionView = [spotViewPos[0], spotViewPos[1], spotViewPos[2]];

    //Transforms direction into view space
    const dirOut = glMatrix.vec3.create();
    glMatrix.vec3.transformMat3(dirOut, spotWorldDir, viewRotation);
    glMatrix.vec3.normalize(dirOut, dirOut);
    spotDirectionView = [dirOut[0], dirOut[1], dirOut[2]];
  }


  if (playerInitialized && groundInitialized){

      //Updates players position
      player.updatePosition();

      //Player Draw
      let modelMatrix = glMatrix.mat4.create();
      glMatrix.mat4.translate(modelMatrix, modelMatrix, player.pos);
      glMatrix.mat4.scale(modelMatrix, modelMatrix, player.scale);

      //Rotates player using player's rotation speed
      glMatrix.mat4.rotate(modelMatrix,
                          modelMatrix,
                          globalTime * player.rotSpeed,
                          player.rotAxis,
                          );

      modelViewMatrix = glMatrix.mat4.create();
      glMatrix.mat4.mul(modelViewMatrix, viewMatrix, modelMatrix);
      player.drawable.draw();

      //Ground Draw
      modelMatrix = glMatrix.mat4.create();
      glMatrix.mat4.translate(modelMatrix, modelMatrix, ground.pos);
      glMatrix.mat4.scale(modelMatrix, modelMatrix, ground.scale);

      modelViewMatrix = glMatrix.mat4.create();
      glMatrix.mat4.mul(modelViewMatrix, viewMatrix, modelMatrix);

      ground.drawable.draw();

      //Obstacles Draw
      for(let i = obstacles.length -1; i >= 0; i--){
        
        //Update Player Position
        obstacles[i].updatePosition();

        //Player Collision Check
        if(obstacles[i].checkColis(player) == true){
          obstacles.splice(i,1);
          if(gameState !== GameState.OVER)
            endGame();
          continue;
        }

        //Removes if behind player
        if(obstacles[i].pos[2] > 35){
          obstacles.splice(i,1);
          if(gameState == GameState.PLAYING)
            score += 5;
          if (hudScoreEl) hudScoreEl.textContent = String(score);
          continue;
        }

        //Draws Particles
        drawParticles(obstacles[i], viewMatrix);

        modelMatrix = glMatrix.mat4.create();

        //Updates obstacle position & rotates obstacle
        glMatrix.mat4.translate(modelMatrix, modelMatrix, obstacles[i].pos);
        glMatrix.mat4.rotate(modelMatrix,
                            modelMatrix,
                            globalTime * obstacles[i].rotSpeed,
                            obstacles[i].rotAxis,
                            );

        glMatrix.mat4.scale(modelMatrix, modelMatrix, obstacles[i].scale);

        modelViewMatrix = glMatrix.mat4.create();
        glMatrix.mat4.mul(modelViewMatrix, viewMatrix, modelMatrix);

        obstacles[i].drawable.draw();
      }

  }
}

//Texture mode is used to determine which type of mapping to do:
//mapMode = 0: sphereMap
//mapMode = 1: cubeMap (all faces 1 image)
//mapMode = 2: cubeMap (uses cube strip for faces)
function createDrawable(vertSource, fragSource, objData, material, img, mapMode = 0){

  if(mapMode < 0 || mapMode > 2){
    console.error("mapMode must be between 0 & 2 (inclusive)")
  }

  myShader = new ShaderProgram(vertSource, fragSource);
  parsedData = new OBJData(objData);
  let rawData = parsedData.getFlattenedDataFromModelAtIndex(0);
  let vertCoords;

  //Normal Buffer
  let vertexNormalBuffer = new VertexArrayData(
    rawData.normals,
    gl.FLOAT,
    3
  );

  //Generates Buffers on the GPU using the geometry data pulled from the obj
  let vertexPositionBuffer = new VertexArrayData(
    rawData.vertices, 
    gl.FLOAT,         
    3                 
  );

  if(mapMode === 0){
    vertCoords = sphereCoords(rawData.vertices);
  }else if(mapMode === 1){
    vertCoords = new Float32Array([
        0, 0,  1, 0,  1, 1,   //Face 1
        0, 0,  1, 1,  0, 1,
        0, 0,  1, 0,  1, 1,   //Face 2
        0, 0,  1, 1,  0, 1,
        0, 0,  1, 0,  1, 1,   //Face 3
        0, 0,  1, 1,  0, 1,
        0, 0,  1, 0,  1, 1,   //Face 4
        0, 0,  1, 1,  0, 1,
        0, 0,  1, 0,  1, 1,   //Face 5
        0, 0,  1, 1,  0, 1,
        0, 0,  1, 0,  1, 1,   //Face 6
        0, 0,  1, 1,  0, 1])

  }else{
    let coords = [];
    let faceCount = 6;
    for (let f = faceCount; f > 0; f--){
      let u0 = f / faceCount;
      let u1 = (f + 1) / faceCount;
      coords.push(
        u0, 0,  u1, 0,  u1, 1,
        u0, 0,  u1, 1,  u0, 1
      );
    }
    vertCoords = new Float32Array(coords);
  }

  let vertexTexCoordBuff = new VertexArrayData(vertCoords, gl.FLOAT, 2);
  let texture = setupTexture(img);

  let bufferMap = {
    'aVertexPosition': vertexPositionBuffer,
    'aVertexNormal': vertexNormalBuffer,
    'aTexcoord': vertexTexCoordBuff
  };

  let drawable = new Drawable(myShader, bufferMap, null, rawData.vertices.length / 3);

  //Uniforms
  drawable.uniformLocations = myShader.getUniformLocations([
    'uModelViewMatrix', 'uProjectionMatrix',
    'uLightDirection', 'uLightColor',
    'uLightIntensity',
    'uSpotPosition', 'uSpotDirection',
     'uSpotColor', 'uSpotInnerCos',
    'uSpotOuterCos', 'uSpotIntensity',
    'uNormalMatrix', 'uTexture',
    'uMaterialAmbient', 'uMaterialDiffuse',
    'uMaterialSpecular','uMaterialShininess',
    'uAmbientStrength' 
  ]);

  drawable.uniformSetup = () => {
    gl.uniformMatrix4fv(
      drawable.uniformLocations.uProjectionMatrix,
      false,
      projectionMatrix
    );

    gl.uniformMatrix4fv(
      drawable.uniformLocations.uModelViewMatrix,
      false,
      modelViewMatrix
    );


    //Binding Texture
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.uniform1i(drawable.uniformLocations.uTexture, 0);

    //Material Properties
    gl.uniform3fv(drawable.uniformLocations.uMaterialAmbient, material.ambient);
    gl.uniform3fv(drawable.uniformLocations.uMaterialDiffuse, material.diffuse);
    gl.uniform3fv(drawable.uniformLocations.uMaterialSpecular, material.specular);
    gl.uniform1f(drawable.uniformLocations.uMaterialShininess, material.shininess);

    //Directional Light Stuffs
    gl.uniform3fv(drawable.uniformLocations.uLightDirection, lightDirectionView);
    gl.uniform3f(drawable.uniformLocations.uLightColor, 1.0, 1.0, 1.0);
    gl.uniform1f(drawable.uniformLocations.uLightIntensity, 1.0);

    //Come Back to me
    const normalMatrix = glMatrix.mat3.create();
    glMatrix.mat3.normalFromMat4(normalMatrix, modelViewMatrix);
    gl.uniformMatrix3fv(drawable.uniformLocations.uNormalMatrix, false, normalMatrix);
    gl.uniform1f(drawable.uniformLocations.uAmbientStrength, 0.5);

    //SpotLight Stuffs
    gl.uniform3fv(drawable.uniformLocations.uSpotPosition, spotPositionView);
    gl.uniform3fv(drawable.uniformLocations.uSpotDirection, spotDirectionView);
    gl.uniform3f(drawable.uniformLocations.uSpotColor, 1.0, 0.95, 0.8);
    //Spotlight outer & inner cosines
    gl.uniform1f(drawable.uniformLocations.uSpotInnerCos, Math.cos(degreesToRadians(12)));
    gl.uniform1f(drawable.uniformLocations.uSpotOuterCos, Math.cos(degreesToRadians(25)));
    gl.uniform1f(drawable.uniformLocations.uSpotIntensity, 1.2);
  };

  return drawable;
}

function initializePlayer(vertSource, fragSource, objData) {

  player = new Player(vertSource, fragSource, objData);
  player.pos[1] = -7.5;
  player.pos[2] = 25;
  player.scaleObj(5);

  playerInitialized = true;
}

function initializeGround(vertSource, fragSource, groundData) {

    let img = new Image();
    img.src = "resources/textures/Wire.png";

    //Material is Obsidian
    const material = { ambient:   [0.05375, 0.05, 0.06625, 0.82],
                      diffuse:   [0.18275, 0.17, 0.22525, 0.82],
                      specular:  [0.332741, 0.328634, 0.346435, 0.82],
                      shininess: 38.4};

  ground = new GameObject(vertSource, fragSource, groundData, material, img, 1);
  ground.pos[1] = -10;
  ground.scaleObj(60);

  groundInitialized = true;
}


function calcScale(objData, mult = 1){
  parsedData = new OBJData(objData);
  let rawData = parsedData.getFlattenedDataFromModelAtIndex(0);

  let xSpan = rawData.boundingBox.maxX - rawData.boundingBox.minX;
  let ySpan = rawData.boundingBox.maxY - rawData.boundingBox.minY;
  let zSpan = rawData.boundingBox.maxZ - rawData.boundingBox.minZ;

  let longestSpan = Math.max(xSpan, ySpan, zSpan);

  if(longestSpan <= 0) return [1, 1, 1];

  let scale = mult / longestSpan;

  return [scale, scale, scale];
}

function calcRadius(objData, mult = 1) {
  const parsedData = new OBJData(objData);
  const rawData = parsedData.getFlattenedDataFromModelAtIndex(0);
  const vertices = rawData.vertices;

  //Finds Model's center
  const bounds = rawData.boundingBox;
  const centerX = (bounds.minX + bounds.maxX) / 2;
  const centerY = (bounds.minY + bounds.maxY) / 2;
  const centerZ = (bounds.minZ + bounds.maxZ) / 2;

  let xSpan = bounds.maxX - bounds.minX;
  let ySpan = bounds.maxY - bounds.minY;
  let zSpan = bounds.maxZ - bounds.minZ;

  let longestSpan = Math.max(xSpan, ySpan, zSpan);
  let scale = mult / longestSpan;

  let minDistanceSquared = Infinity;

  //Finds the furthest vertex from the center
  for (let i = 0; i < vertices.length; i += 3) {
    const dx = vertices[i] - centerX;
    const dy = vertices[i + 1] - centerY;
    const dz = vertices[i + 2] - centerZ;

    const distanceSquared = dx * dx + dy * dy + dz * dz;

    if(distanceSquared < minDistanceSquared){
      minDistanceSquared = distanceSquared;
    }
  }
  
  return Math.sqrt(minDistanceSquared) * scale;
}

function spawnObject(){
  let xPositions = [-10, 0, 10];
  let obstacle1 = new Obstacle(obstVert, obstFrag, obstData);
  let obstacle2 = new Obstacle(obstVert, obstFrag, obstData);

  //Prevents the same pattern from being selected 3 times in a row
  let patternSelect;
  do {
    patternSelect = Math.floor(Math.random() * 3);
  } while (
    last2Patterns.length >= 2 &&
    last2Patterns[0] === patternSelect &&
    last2Patterns[1] === patternSelect
  );

  last2Patterns.push(patternSelect);
  if (last2Patterns.length > 2) last2Patterns.shift();

  obstacle1.pos[2] = -80;
  obstacle1.pos[1] = -8;
  obstacle2.pos[2] = -80;
  obstacle2.pos[1] = -8;

  switch(patternSelect){
    case 0:
      obstacle1.pos[0] = xPositions[0];
      obstacle2.pos[0] = xPositions[1];
      break;
    case 1:
      obstacle1.pos[0] = xPositions[0];
      obstacle2.pos[0] = xPositions[2];
      break;
    case 2:
      obstacle1.pos[0] = xPositions[1];
      obstacle2.pos[0] = xPositions[2];
      break;
  }

  obstacles.push(obstacle1);
  obstacles.push(obstacle2);
}


function setupParticles(vertSource, fragSource) {
  particleProgram = new ShaderProgram(vertSource, fragSource);

  //Creates array to hold particle attributes (3 seeds, 3 dir, 1 phase)
  const data = new Float32Array(particleCount * 7);

  for (let i = 0; i < particleCount; i++) {
    //Random unit direction
    const u = Math.random() * 2.0 - 1.0;
    const theta = Math.random() * Math.PI * 2.0;
    const r = Math.sqrt(1.0 - u * u);
    const dx = r * Math.cos(theta);
    const dy = u;
    const dz = r * Math.sin(theta);

    const o = i * 7;
    data[o + 0] = Math.random(); //Seeds
    data[o + 1] = Math.random();
    data[o + 2] = Math.random();
    data[o + 3] = dx;            //dir
    data[o + 4] = dy;
    data[o + 5] = dz;
    data[o + 6] = Math.random(); //phase
  }

  particleVAO = gl.createVertexArray();
  gl.bindVertexArray(particleVAO);

  particleVBO = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, particleVBO);
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);

  const stride = 7 * 4;
  const locSeed  = gl.getAttribLocation(particleProgram.program, 'aSeed');
  const locDir   = gl.getAttribLocation(particleProgram.program, 'aDir');
  const locPhase = gl.getAttribLocation(particleProgram.program, 'aPhase');

  if (locSeed !== -1) {
    gl.enableVertexAttribArray(locSeed);
    gl.vertexAttribPointer(locSeed, 3, gl.FLOAT, false, stride, 0);
  }
  if (locDir !== -1) {
    gl.enableVertexAttribArray(locDir);
    gl.vertexAttribPointer(locDir, 3, gl.FLOAT, false, stride, 3 * 4);
  }
  if (locPhase !== -1) {
    gl.enableVertexAttribArray(locPhase);
    gl.vertexAttribPointer(locPhase, 1, gl.FLOAT, false, stride, 6 * 4);
  }

  gl.bindVertexArray(null);

  particleUniforms = {
    uModelView:  gl.getUniformLocation(particleProgram.program, 'uModelViewMatrix'),
    uProjection: gl.getUniformLocation(particleProgram.program, 'uProjectionMatrix'),
    uTime:       gl.getUniformLocation(particleProgram.program, 'uTime'),
    uBallRadius: gl.getUniformLocation(particleProgram.program, 'uBallRadius'),
    uLifetime:   gl.getUniformLocation(particleProgram.program, 'uLifetime'),
    uPopSpeed:   gl.getUniformLocation(particleProgram.program, 'uPopSpeed'),
    uRiseSpeed:  gl.getUniformLocation(particleProgram.program, 'uRiseSpeed'),
    uBasePointSize: gl.getUniformLocation(particleProgram.program, 'uBasePointSize'),
    uTint:       gl.getUniformLocation(particleProgram.program, 'uTint'),
    uIntensity:  gl.getUniformLocation(particleProgram.program, 'uIntensity'),
  };

  particleInitialized = true;
}

function drawParticles(ball, viewMatrix) {
  if (!particleInitialized) return;

  const model = glMatrix.mat4.create();
  glMatrix.mat4.translate(model, model, ball.pos);

  const mv = glMatrix.mat4.create();
  glMatrix.mat4.mul(mv, viewMatrix, model);

  gl.useProgram(particleProgram.program);
  gl.uniformMatrix4fv(particleUniforms.uModelView, false, mv);
  gl.uniformMatrix4fv(particleUniforms.uProjection, false, projectionMatrix);
  gl.uniform1f(particleUniforms.uTime, globalTime);
  gl.uniform1f(particleUniforms.uBallRadius, ball.radius);
  gl.uniform1f(particleUniforms.uLifetime, 0.8);
  gl.uniform1f(particleUniforms.uPopSpeed, 1.5);
  gl.uniform1f(particleUniforms.uRiseSpeed, 2.0);
  gl.uniform1f(particleUniforms.uBasePointSize, 14.0);
  gl.uniform3fv(particleUniforms.uTint, ball.particleColor);
  gl.uniform1f(particleUniforms.uIntensity, 1.0);

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
  gl.depthMask(false);

  gl.bindVertexArray(particleVAO);
  gl.drawArrays(gl.POINTS, 0, particleCount);
  gl.bindVertexArray(null);

  gl.depthMask(true);
  gl.disable(gl.BLEND);
}


//Returns Texture
function setupTexture(img){
  //Creates texture
  let texture = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, texture);

  //Fill the texture with a 1x1 blue pixel (Temp)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0,
                gl.RGBA, gl.UNSIGNED_BYTE,
                new Uint8Array([0, 0, 255, 255]));

  //Uploads Texture
  function upload(){
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);

    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  }

  //Uploads image
  if(img.complete){
    upload();
  }else{
    img.addEventListener('load', upload);
  }

  return texture;
}


//Uses Sphere mapping to generate coords
function sphereCoords(positions){
  let coords = [];
  for(let i = 0; i < positions.length; i += 3){
    let x = positions[i];
    let y = positions[i+1];
    let z = positions[i+2];
    let len = Math.sqrt(x*x + y*y + z*z) || 1;
    let nx = x/len, ny = y/len, nz = z/len;
    let u = 0.5 + Math.atan2(nz, nx) / (2 * Math.PI);
    let v = 0.5 - Math.asin(ny) / Math.PI;
    coords.push(u, v);
  }
  return new Float32Array(coords);
}

function startGame() {
  score       = 0;
  spawnTimer  = 0.0;
  globalTime  = 0.0;
  obstacles.length = 0;
  last2Patterns.length = 0;

  if (playerInitialized) {
    player.xPosIndx = 1;
    player.updatePosition();
  }

  if (hudScoreEl) hudScoreEl.textContent = String(score);
  if (startScreenEl) startScreenEl.classList.add('hidden');
  if (endScreenEl)   endScreenEl.classList.add('hidden');


  if (bgMusicEl) {
    try {
      bgMusicEl.volume = 0.25;
      bgMusicEl.currentTime = 0;
      bgMusicEl.play();
    } catch (e) {
      console.warn("Music play() threw:", e);
    }
  }

  gameState = GameState.PLAYING;
}

function endGame() {
  if (finalScoreEl)  finalScoreEl.textContent = String(score);
  if (endScreenEl)   endScreenEl.classList.remove('hidden');
  if (bgMusicEl) bgMusicEl.pause();
  gameState = GameState.OVER;
  gameOverTime = performance.now() * 0.001;
  playDeadSfx();
}


//Sound Effect Functions
function playShiftSfx(){
    try {
    shiftSfx.currentTime = 0;
    const p = shiftSfx.play();
    if (p && typeof p.catch === 'function') {
      p.catch(err => console.warn("shiftSfx play() rejected:", err));
    }
  } catch (e) {
    console.warn("shiftSfx play() threw:", e);
  }
}

function playDeadSfx(){
    try {
    deadSfx.currentTime = 0;
    const p = deadSfx.play();
    if (p && typeof p.catch === 'function') {
      p.catch(err => console.warn("deadSfx play() rejected:", err));
    }
  } catch (e) {
    console.warn("deadSfx play() threw:", e);
  }
}

// After all the DOM has loaded, we can run the main function.
window.onload = main;