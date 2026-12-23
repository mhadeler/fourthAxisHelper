import fs from 'fs';

export type Tool = {
    tool_name?: string;
    bit_width: number;
    spindle_speed: number;
    feed_rate: number;
    step_down: number;
    plunge_feed_rate: number;
}

export type FourthAxisConstructorOptions = {
    startX: number;
    startY?: number;
    startZ: number;
    minZ: number;
    tools: Tool[];
    xOffset?: number;
    zOffset?: number;
    fourth_axis_speed?: number;
}

export default class FourthAxisHelper {
    #x: number;
    #y: number;
    #z: number;
    #a = 0;

    #output = '';

    #tools: Tool[];
    #current_tool: Tool;
    #currentToolNum = 1;

    #half_bit: number;
    #step_down: number;
    #spindle_speed: number;
    #feed_rate: number;
    #plunge_feed_rate: number;
    #fourth_axis_speed: number;

    startX: number;
    startY: number;
    startZ: number;
    minZ: number;
    maxZ: number;

    xOffset: number;
    zOffset: number;

    constructor ({
        startX, 
        startY = 0, 
        startZ,
        minZ,
        tools,
        xOffset = -20.74,
        zOffset = 0.10,
        fourth_axis_speed = 500
    }: FourthAxisConstructorOptions) {

        this.#tools = tools;
        this.#current_tool = this.#tools[this.#currentToolNum-1]!;

        this.#half_bit = this.#current_tool.bit_width/2;
        this.#step_down = this.#current_tool.step_down;
        this.#spindle_speed = this.#current_tool.spindle_speed;
        this.#fourth_axis_speed = fourth_axis_speed;

        this.#feed_rate = this.#current_tool.feed_rate;
        this.#plunge_feed_rate = this.#current_tool.plunge_feed_rate;

        this.startX = startX;
        this.startY = startY;
        this.startZ = startZ;
        this.minZ = minZ;
        this.maxZ = startZ;

        this.xOffset = xOffset;
        this.zOffset = zOffset;

        this.#x = startX + xOffset;
        this.#y = startY;
        this.#z = startZ + zOffset;

        for (const tool in tools) {
            this.#output += `; T${parseInt(tool)+1} - ${tools[tool]?.tool_name} \n`;
        }

        this.#addStartCodes(fourth_axis_speed);
    }

    #addStartCodes (fourth_axis_speed: number) {
        this.#output += `\
G90 G21 ; Absolute positioning (G90) -- millimeter units (G21)   
T${this.#currentToolNum} M6 ; Auto tool change - no wireless probe
M7 ; Start airflow
G92.4 A0 R0 ; Set homing
S${this.#spindle_speed} M3 ; Set spindle speed (rpm)
 
G0 X${this.#x.toFixed(2)}
G0 Y${this.#y.toFixed(2)}
G1 Z${this.#z.toFixed(2)}
G1 A${this.#a.toFixed(0)} F${fourth_axis_speed}
; start custom gcode
`
    }

    #addEndCodes () {
        this.#output += `\
; end custom gcode
G0 Z${this.maxZ + 5}
G0 Y${this.maxZ + 5}
M9
M05
G28
M02
`
    }

    #round2DecimalPlaces(num: number) {
        return Math.round((num + Number.EPSILON) * 100) / 100;
    }

    get x() { return this.#x - this.xOffset }
    get y() { return this.#y }
    get z() { return this.#z - this.zOffset }
    get current_tool() { return this.#current_tool }

    move(
        x_position?: number,
        y_position?: number,
        z_position?: number,
        degrees?: number,
    ) {
        let line = 'G1 ';

        if (x_position) {
            this.setX(x_position);
            line += `X${this.#x.toFixed(2)} `
        }
        if (y_position) {
            this.setY(y_position);
            line += `Y${this.#y.toFixed(2)} `
        }
        if (z_position) {
            this.setZ(z_position);
            line += `Z${this.#z.toFixed(2)} `
        }
        if (degrees) {
            this.#a += degrees;
            line += `A${this.#a.toFixed(0)} `
        }
        line += `\n`;
        this.#output += line;
    }

    moveRapid(
        x_position?: number,
        y_position?: number,
        z_position?: number,
        degrees?: number,
    ) {
        let line = 'G0 ';

        if (x_position) {
            this.setX(x_position);
            line += `X${this.#x.toFixed(2)} `
        }
        if (y_position) {
            this.setY(y_position);
            line += `Y${this.#y.toFixed(2)} `
        }
        if (z_position) {
            this.setZ(z_position);
            line += `Z${this.#z.toFixed(2)} `
        }
        if (degrees) {
            this.#a += degrees;
            line += `A${this.#a.toFixed(0)} `
        }
        line += `\n`;
        this.#output += line;
    }

    moveRelative(
        x_relative?: number,
        y_relative?: number,
        z_relative?: number,
        degrees?: number,
    ) {
        let line = 'G1 ';

        if (x_relative) {
            this.setXRelative(x_relative);
            line += `X${this.#x.toFixed(2)} `
        }
        if (y_relative) {
            this.setYRelative(y_relative);
            line += `Y${this.#y.toFixed(2)} `
        }
        if (z_relative) {
            this.setZRelative(z_relative);
            line += `Z${this.#z.toFixed(2)} `
        }
        if (degrees) {
            this.#a += degrees;
            line += `A${this.#a.toFixed(0)} `
        }
        line += `\n`;
        this.#output += line;
    }

    #outputX() {
        if (this.#feed_rate !== this.#current_tool.feed_rate) {
            this.#feed_rate = this.#current_tool.feed_rate;
            this.#output += `G1 X${this.#x.toFixed(2)} F${this.#feed_rate} \n`;
        } else {
            this.#output += `G1 X${this.#x.toFixed(2)} \n`;
        }
    }

    setX(xVal: number) { 
        this.#x = this.#round2DecimalPlaces(xVal + this.xOffset);
    }

    setXRelative(relAmount: number) { 
        this.#x = this.#round2DecimalPlaces(this.#x + relAmount)
    }

    moveX(xVal: number) { 
        this.setX(xVal);
        this.#outputX();
    }

    moveXRapid(xVal: number) {
        this.setX(xVal);
        this.#output += `G0 X${this.#x.toFixed(2)} \n`;
    }

    moveXWithRotation(
        xVal: number,
        degrees: number,
    ) {
        this.setX(xVal);
        this.#a += degrees;
        this.#output += `G1 X${this.#x.toFixed(2)} A${this.#a.toFixed(2)} \n`;
    }

    moveXRelative(relAmount: number) {
        this.setXRelative(relAmount);
        this.#outputX();
    }

    moveXRelativeRapid(relAmount: number) {
        this.setXRelative(relAmount);
        this.#output += `G0 X${this.#x.toFixed(2)} \n`;
    }

    moveXRelativeWithRotation(
        relAmount: number,
        degrees: number,
    ) {
        this.setXRelative(relAmount);
        this.#a += degrees;
        this.#output += `G1 X${this.#x.toFixed(2)} A${this.#a.toFixed(2)} \n`;
    }

    #outputY() {
        if (this.#feed_rate !== this.#current_tool.feed_rate) {
            this.#feed_rate = this.#current_tool.feed_rate;
            this.#output += `G1 Y${this.#y.toFixed(2)} F${this.#feed_rate} \n`;
        } else {
            this.#output +=  `G1 Y${this.#y.toFixed(2)} \n`
        } 
    }

    setY(yVal: number) { 
        this.#y = this.#round2DecimalPlaces(yVal); 
    }

    setYRelative(relAmount: number) { 
        this.#y = this.#round2DecimalPlaces(this.#y + relAmount);
    }

    moveY(yVal: number) {
        this.setY(yVal);
        this.#outputY();
    }

    moveYRapid(yVal: number) {
        this.setY(yVal);
        this.#output +=  `G0 Y${this.#y.toFixed(2)} \n`;
    }

    moveYWithRotation(
        yVal: number,
        degrees: number,
    ) {
        this.setY(yVal);
        this.#a += degrees;
        this.#output += `G1 Y${this.#y.toFixed(2)} A${this.#a.toFixed(2)} \n`;
    }

    moveYRelative(relAmount: number) {
        this.setY(this.#y + relAmount);
        this.#outputY();
    }

    moveYRelativeRapid(relAmount: number) {
        this.setY(this.#y + relAmount);
        this.#output +=  `G0 Y${this.#y.toFixed(2)} \n`;
    }

    moveYRelativeWithRotation(
        relAmount: number,
        degrees: number,
    ) {
        this.setYRelative(relAmount);
        this.#a += degrees;
        this.#output += `G1 Y${this.#y.toFixed(2)} A${this.#a.toFixed(2)} \n`;
    }

    resetY() { 
        if (this.#y!== this.startY) {
            this.moveY(this.startY);
        }
    }

    moveXYWithRotation(
        xVal: number,
        yVal: number,
        degrees: number,
    ) {
        this.setX(xVal);
        this.setY(yVal);
        this.#a += degrees;
        this.#output += `G1 X${this.#x.toFixed(2)} Y${this.#y.toFixed(2)} A${this.#a.toFixed(2)} \n`;
    }

    moveXYRelativeWithRotation(
        relXAmount: number,
        relYAmount: number,
        degrees: number,
    ) {
        this.setXRelative(relXAmount);
        this.setYRelative(relYAmount);
        this.#a += degrees;
        this.#output += `G1 X${this.#x.toFixed(2)} Y${this.#y.toFixed(2)} A${this.#a.toFixed(2)} \n`;
    }

    #outputZ() {
        if (this.#plunge_feed_rate !== this.#current_tool.plunge_feed_rate) {
            this.#plunge_feed_rate = this.#current_tool.plunge_feed_rate;
            this.#output += `G1 Z${this.#z.toFixed(2)} F${this.#plunge_feed_rate} \n`;
        } else {
            this.#output +=  `G1 Z${this.#z.toFixed(2)} \n`;
        } 
    }

    setZ(zVal: number) { 
        this.#z = this.#round2DecimalPlaces(zVal + this.zOffset); 
    }

    setZRelative(relAmount: number) { 
        this.#z = this.#round2DecimalPlaces(this.#z + relAmount);
    }

    moveZ(zVal: number) {
        this.setZ(zVal);
        this.#outputZ();
    }

    moveZRelative(relAmount: number) {
        this.setZRelative(relAmount);
        this.#outputZ();
    }

    resetZ() {
        if (this.z !== this.startZ) {
            this.moveZ(this.startZ);
        } 
    }

    saveStartZ(newStartZ = this.z) { this.startZ = newStartZ }

    stepDown(step_amount = this.#step_down) {
        this.moveZRelative(-step_amount);
    }

    #outputA(speed?: number) {
        this.#output += `G1 A${this.#a.toFixed(0)} F${speed || this.#fourth_axis_speed} \n`; 
    }

    rotate4thAxis(degrees: number, speed?: number) {
        this.#a += degrees;
        this.#outputA(speed);
    }

    rotate4thAxisRapid(degrees: number) {
        this.#a += degrees;
        this.#output += `G0 A${this.#a.toFixed(0)} \n`; 
    }

    cutRingAtLength(
        cut_end: 'head' | 'tail' | 'center' = 'center', 
        cut_x_position?: number, 
        end_z = this.minZ,
        reset_cut_end_offset: boolean = true,
        climb = true,
    ) {
        const direction = climb ? 1 : -1;

        this.resetZ();
        if (typeof cut_x_position === 'number') {
            this.setX(cut_x_position);
        }

        // Set bit width offset for cut_end settings
        if (cut_end === 'tail') {
            this.setXRelative(this.#half_bit);
        } else if (cut_end === 'head') {
            this.setXRelative(-this.#half_bit);
        }
        this.#outputX();

        while (this.z > (end_z + this.#step_down)) {
            this.stepDown();
            this.rotate4thAxis(360 * direction);
        }
        if (this.z > end_z) {
            this.moveZ(end_z);
            this.rotate4thAxis(360 * direction);
        }
        this.resetZ();

        // Reset bit width offset
        if (reset_cut_end_offset) {
            if (cut_end === 'tail') {
                this.moveXRelative(-this.#half_bit);
            } else if (cut_end === 'head') {
                this.moveXRelative(this.#half_bit);
            }
        }
    }

    millToRadiusSmooth(
        min_x: number, 
        max_x: number, 
        radius: number, 
        x_step_amount = this.#half_bit,
        climb = true,
    ) {
        this.resetZ();
        this.resetY();

        const min = Math.min(min_x, max_x);
        const max = Math.max(min_x, max_x);
        const direction = climb ? 1 : -1;

        const spins = Math.ceil((max - min) / x_step_amount);

        this.moveX(max - this.#half_bit);

        const radiusPass = () => {
            this.rotate4thAxis(360 * direction);

            const distanceX = max - min;
            const deg = 360 * spins * direction;
            this.moveXRelativeWithRotation(-distanceX, deg);

            this.rotate4thAxis(360 * direction);
        }

        while (this.z > radius + this.#step_down) {
            this.stepDown();
            
            radiusPass();

            // Give Z clearance and reset X
            this.moveZRelative(2);
            this.moveX(max - this.#half_bit);
            this.moveZRelative(-2);
        }

        if (this.z > radius) {
            this.moveZ(radius);
            radiusPass();
        }

        this.resetZ();
    }

    millToRadius(
        min_x: number, 
        max_x: number, 
        radius: number, 
        x_step_amount = this.#half_bit,
        climb = true,
    ) {
        this.resetZ();
        this.resetY();

        const min = Math.min(min_x, max_x);
        const max = Math.max(min_x, max_x);
        const direction = climb ? 1 : -1;

        const radiusPass = () => {
            this.rotate4thAxis(360 * direction);
            while (this.x > (min + this.#half_bit + x_step_amount)) {
                this.moveXRelative(-x_step_amount);
                this.rotate4thAxis(360 * direction);
            }
            if (this.x  > (min + this.#half_bit)) {
                this.moveX(min + this.#half_bit);
                this.rotate4thAxis(360 * direction);
            }
        }

        this.moveX(max - this.#half_bit);

        while (this.z > radius + this.#step_down) {
            this.stepDown();
            radiusPass();

            // Give Z clearance and reset X
            this.moveZRelative(2);
            this.moveX(max - this.#half_bit);
            this.moveZRelative(-2);
        }
        if (this.z > radius) {
            this.moveZ(radius);
            radiusPass();
        }

        this.resetZ();
    }

    clockwiseArc(
        relative_end_x: number,
        relative_end_y: number,
        relative_center_x: number,
        relative_center_y: number,
    ) {
        this.setXRelative(relative_end_x);
        this.setYRelative(relative_end_y);
        this.#output += `G2 X${this.#x.toFixed(2)} Y${this.#y.toFixed(2)} I${relative_center_x.toFixed(2)} J${relative_center_y.toFixed(2)} \n`;
    }

    counterClockwiseArc(
        relative_end_x: number,
        relative_end_y: number,
        relative_center_x: number,
        relative_center_y: number,
    ) {
        this.setXRelative(relative_end_x);
        this.setYRelative(relative_end_y);
        this.#output += `G3 X${this.#x.toFixed(2)} Y${this.#y.toFixed(2)} I${relative_center_x.toFixed(2)} J${relative_center_y.toFixed(2)} \n`;
    }

    addCustomGCode(custom_code: string) {
        this.#output += custom_code;
        this.#output += `\n`;
    }

    #clockwiseCircleFromLeft(circleOffset: number) {
        this.#output += `G2 X${this.#x.toFixed(2)} Y${this.#y.toFixed(2)} I${circleOffset.toFixed(2)} J0 \n`;
    }

    #counterClockwiseCircleFromLeft(circleOffset: number) {
        this.#output += `G3 X${this.#x.toFixed(2)} Y${this.#y.toFixed(2)} I${circleOffset.toFixed(2)} J0 \n`;
    }

    cutHole(
        radius: number, 
        hole_x_position?: number, 
        end_z = this.minZ,
        climb = true,
    ) {
        this.resetZ();

        const circleOffset = radius - this.#half_bit;
        const circleFunction = climb ? this.#clockwiseCircleFromLeft.bind(this) : this.#counterClockwiseCircleFromLeft.bind(this);

        if (typeof hole_x_position === 'number') {
            this.moveX(hole_x_position - circleOffset);
        } else {
            this.moveXRelative(-circleOffset);
        }

        circleFunction(circleOffset);

        while (this.z > end_z + this.#step_down) {
            this.stepDown();
            circleFunction(circleOffset);
        }
        if (this.z > end_z) {
            this.moveZ(end_z);
            circleFunction(circleOffset);
        }

        this.moveXRelative(circleOffset);
        this.resetZ();
    }

    flatten(
        min_x: number, 
        max_x: number, 
        y_deviation: number, 
        end_z: number, 
        step_amount = this.#step_down
    ) {
        this.resetZ();

        const min = Math.min(min_x, max_x);
        const max = Math.max(min_x, max_x);

        this.moveY(y_deviation - this.#half_bit);

        const flatteningPass = () => {
            this.moveY(this.#y * -1);
            while (this.#x > (min + this.#half_bit + step_amount)) {
                this.moveXRelative(-step_amount);
                this.moveY(this.#y * -1);
            }
            if (this.#x > (min + this.#half_bit)) {
                this.moveX(min + this.#half_bit);
                this.moveY(this.#y * -1);
            }
        }

        while (this.z > end_z + step_amount) {
            this.moveX(max - this.#half_bit);
            this.stepDown(step_amount);
            flatteningPass();
        }
        if (this.z > end_z) {
            this.moveX(max - this.#half_bit);
            this.moveZ(end_z);
            flatteningPass();
        }

        this.resetZ();
        this.resetY();

    }

    peckPlunge(
        step: number,
        x_position?: number,
        y_position?: number,
        end_z: number = this.minZ,
        feed_rate?: number,
    ) {
        let peckZ = this.z - step;

        while (peckZ > end_z) {
            this.plunge(x_position, y_position, peckZ, feed_rate);
            peckZ -= step;
        }

        if (peckZ < end_z) {
            this.plunge(x_position, y_position, end_z, feed_rate);
        }
    }

    plunge(
        x_position?: number,
        y_position?: number,
        end_z: number = this.minZ,
        feed_rate?: number,
    ) {
        this.resetZ();
        if (typeof x_position === 'number') {
            this.moveX(x_position);
        }
        if (typeof y_position === 'number') {
            this.moveX(y_position);
        }

        if (feed_rate && typeof feed_rate === 'number') {
            const temp_feed_rate = this.#current_tool.plunge_feed_rate;
            this.#current_tool.plunge_feed_rate = feed_rate;
            this.moveZ(end_z);
            this.resetZ();
            this.#current_tool.plunge_feed_rate = temp_feed_rate;
        } else {
            this.moveZ(end_z);
            this.resetZ();
        }
    }

    millThreads(
        majorDiameter: number,                                  // Nominal thread diameter (e.g., 6 for M6)
        pitch: number,                                          // Thread pitch (e.g., 1.0 for M6x1.0)
        depth: number,                                          // Positive depth to cut (e.g., 10 for 10mm deep)
        passes: number = 1,                                     // Number of radial step-over passes
        x: number = this.#x,                                    // Hole center X
        y: number = this.#y,                                    // Hole center Y
        feedrate: number = this.#current_tool.feed_rate,        // Linear feedrate in mm/min
    ) {
        const fullCutRadius = (majorDiameter - this.#current_tool.bit_width) / 2;
        if (fullCutRadius <= 0) {
            throw new Error("Tool diameter must be smaller than major diameter.");
        }

        // Calculate helical passes from bottom to top (climb milling for RH internal threads)
        const totalTurns = depth / pitch;
        const fullTurns = Math.floor(totalTurns);
        const partialTurn = totalTurns - fullTurns;

        for (let pass = 1; pass <= passes; pass++) {
            const cutRadius = fullCutRadius * (pass / passes);
            const leadInRadius = cutRadius / 2;
            let currentZ = -depth;

            // 1. Rapid to center, then plunge to bottom of hole
            this.#output += `; --- Pass ${pass} of ${passes} (Radius: ${cutRadius.toFixed(4)}mm) ---`;
            this.moveRapid(x, y);
            this.moveZ(currentZ);

            // 2. Helical arc lead-in (180 degrees from center to +X wall, rising half a pitch)
            currentZ += pitch / 2;
            this.#output += `G3 X${(x + cutRadius).toFixed(4)} Y${y.toFixed(4)} Z${currentZ.toFixed(4)} `
                + `I${leadInRadius.toFixed(4)} J0 F${feedrate} \n`;

            // 3. Full 360-degree helical revolutions moving upward
            for (let turn = 0; turn < fullTurns; turn++) {
                currentZ += pitch;
                this.#output += `G3 X${(x + cutRadius).toFixed(4)} Y${y.toFixed(4)} Z${currentZ.toFixed(4)} ` +
                    `I${(-cutRadius).toFixed(4)} J0 \n`;
            }

            // 4. Remaining partial revolution (if depth isn't an exact multiple of pitch)
            if (partialTurn > 0.001) {
                const endAngle = partialTurn * 2 * Math.PI;
                const endX = x + cutRadius * Math.cos(endAngle);
                const endY = y + cutRadius * Math.sin(endAngle);
                currentZ += pitch * partialTurn;
                this.#output += `G3 X${endX.toFixed(4)} Y${endY.toFixed(4)} Z${currentZ.toFixed(4)} ` +
                    `I${(-cutRadius).toFixed(4)} J0 \n`;
            }

            // 5. Return to hole center before retracting so the tool clears the threads
            this.moveRapid(x, y);
            this.resetZ();
        }

    }

    millExternalThreads(
        majorDiameter: number,                                  // Nominal outer diameter of the post (e.g., 6 for M6)
        pitch: number,                                          // Thread pitch (e.g., 1.0 for M6x1.0)
        depth: number,                                          // Positive length of thread to cut (e.g., 10 for 10mm)
        passes: number = 1,                                     // Number of radial step-over passes
        x: number = this.#x,                                    // Post center X
        y: number = this.#y,                                    // Post center Y
        feedrate: number = this.#current_tool.feed_rate,        // Linear feedrate in mm/min
    ) {
        const toolDiameter = this.#current_tool.bit_width;
        const toolRadius = toolDiameter / 2;
        const threadDepth = 0.6134 * pitch;
        const fullCutRadius = (majorDiameter / 2) - threadDepth + toolRadius;

        const totalTurns = depth / pitch;
        const fullTurns = Math.floor(totalTurns);
        const partialTurn = totalTurns - fullTurns;
        const clearance = toolRadius + 1.0;

        for (let pass = 1; pass <= passes; pass++) {
            const radialOffset = threadDepth * (1 - pass / passes);
            const cutRadius = fullCutRadius + radialOffset;
            let currentZ = pitch / 2;

            const entryX = x + cutRadius + clearance;
            const leadInRadius = clearance / 2;

            this.#output += `; --- External RH Pass ${pass} of ${passes} (R=${cutRadius.toFixed(4)}mm) ---\n`;
            this.moveRapid(entryX, y);
            this.moveZ(currentZ);

            currentZ -= pitch / 2;
            this.#output += `G2 X${(x + cutRadius).toFixed(4)} Y${y.toFixed(4)} Z${currentZ.toFixed(4)} ` +
                `I${(-leadInRadius).toFixed(4)} J0 F${feedrate}\n`;

            for (let turn = 0; turn < fullTurns; turn++) {
                currentZ -= pitch;
                this.#output += `G2 X${(x + cutRadius).toFixed(4)} Y${y.toFixed(4)} Z${currentZ.toFixed(4)} ` +
                    `I${(-cutRadius).toFixed(4)} J0\n`;
            }

            let endAngle = 0;
            if (partialTurn > 0.001) {
                endAngle = -partialTurn * 2 * Math.PI;
                const endX = x + cutRadius * Math.cos(endAngle);
                const endY = y + cutRadius * Math.sin(endAngle);
                currentZ -= pitch * partialTurn;
                this.#output += `G2 X${endX.toFixed(4)} Y${endY.toFixed(4)} Z${currentZ.toFixed(4)} ` +
                    `I${(-cutRadius).toFixed(4)} J0\n`;
            }

            const exitRadius = cutRadius + clearance;
            const exitX = x + exitRadius * Math.cos(endAngle);
            const exitY = y + exitRadius * Math.sin(endAngle);
            this.move(exitX, exitY);

            this.resetZ();
        }
    }

    millThreadsLeftHanded(
        majorDiameter: number,
        pitch: number,
        depth: number,
        passes: number = 1,
        x: number = this.#x,
        y: number = this.#y,
        feedrate: number = this.#current_tool.feed_rate,
    ) {
        const toolDiameter = this.#current_tool.bit_width;
        const fullCutRadius = (majorDiameter - toolDiameter) / 2;
        if (fullCutRadius <= 0) {
            throw new Error("Tool diameter must be smaller than major diameter.");
        }

        const threadDepth = 0.6134 * pitch;
        const totalTurns = depth / pitch;
        const fullTurns = Math.floor(totalTurns);
        const partialTurn = totalTurns - fullTurns;

        for (let pass = 1; pass <= passes; pass++) {
            const radialOffset = threadDepth * (1 - pass / passes);
            const cutRadius = fullCutRadius - radialOffset;
            const leadInRadius = cutRadius / 2;
            let currentZ = pitch / 2;

            this.#output += `; --- Internal LH Pass ${pass} of ${passes} (R=${cutRadius.toFixed(4)}mm) ---\n`;
            this.moveRapid(x, y);
            this.moveZ(currentZ);

            currentZ -= pitch / 2;
            this.#output += `G2 X${(x + cutRadius).toFixed(4)} Y${y.toFixed(4)} Z${currentZ.toFixed(4)} ` +
                `I${leadInRadius.toFixed(4)} J0 F${feedrate}\n`;

            for (let turn = 0; turn < fullTurns; turn++) {
                currentZ -= pitch;
                this.#output += `G2 X${(x + cutRadius).toFixed(4)} Y${y.toFixed(4)} Z${currentZ.toFixed(4)} ` +
                    `I${(-cutRadius).toFixed(4)} J0\n`;
            }

            if (partialTurn > 0.001) {
                const endAngle = -partialTurn * 2 * Math.PI;
                const endX = x + cutRadius * Math.cos(endAngle);
                const endY = y + cutRadius * Math.sin(endAngle);
                currentZ -= pitch * partialTurn;
                this.#output += `G2 X${endX.toFixed(4)} Y${endY.toFixed(4)} Z${currentZ.toFixed(4)} ` +
                    `I${(-cutRadius).toFixed(4)} J0\n`;
            }

            this.move(x, y);
            this.resetZ();
        }
    }

    millExternalThreadsLeftHanded(
        majorDiameter: number,
        pitch: number,
        depth: number,
        passes: number = 1,
        x: number = this.#x,
        y: number = this.#y,
        feedrate: number = this.#current_tool.feed_rate,
    ) {
        const toolDiameter = this.#current_tool.bit_width;
        const toolRadius = toolDiameter / 2;
        const threadDepth = 0.6134 * pitch;
        const fullCutRadius = (majorDiameter / 2) - threadDepth + toolRadius;

        const totalTurns = depth / pitch;
        const fullTurns = Math.floor(totalTurns);
        const partialTurn = totalTurns - fullTurns;
        const clearance = toolRadius + 1.0;

        for (let pass = 1; pass <= passes; pass++) {
            const radialOffset = threadDepth * (1 - pass / passes);
            const cutRadius = fullCutRadius + radialOffset;
            let currentZ = -depth;

            const entryX = x + cutRadius + clearance;
            const leadInRadius = clearance / 2;

            this.#output += `; --- External LH Pass ${pass} of ${passes} (R=${cutRadius.toFixed(4)}mm) ---\n`;
            this.moveRapid(entryX, y);
            this.moveZ(currentZ);

            currentZ += pitch / 2;
            this.#output += `G3 X${(x + cutRadius).toFixed(4)} Y${y.toFixed(4)} Z${currentZ.toFixed(4)} ` +
                `I${(-leadInRadius).toFixed(4)} J0 F${feedrate}\n`;

            for (let turn = 0; turn < fullTurns; turn++) {
                currentZ += pitch;
                this.#output += `G3 X${(x + cutRadius).toFixed(4)} Y${y.toFixed(4)} Z${currentZ.toFixed(4)} ` +
                    `I${(-cutRadius).toFixed(4)} J0\n`;
            }

            let endAngle = 0;
            if (partialTurn > 0.001) {
                endAngle = partialTurn * 2 * Math.PI;
                const endX = x + cutRadius * Math.cos(endAngle);
                const endY = y + cutRadius * Math.sin(endAngle);
                currentZ += pitch * partialTurn;
                this.#output += `G3 X${endX.toFixed(4)} Y${endY.toFixed(4)} Z${currentZ.toFixed(4)} ` +
                    `I${(-cutRadius).toFixed(4)} J0\n`;
            }

            const exitRadius = cutRadius + clearance;
            const exitX = x + exitRadius * Math.cos(endAngle);
            const exitY = y + exitRadius * Math.sin(endAngle);
            this.move(exitX, exitY);
            this.resetZ();
        }
    }

    toolChange(toolNum = this.#currentToolNum + 1) {

        if (!this.#tools[toolNum - 1]) {
            throw new Error("Requested tool doesn't exist");
        }

        this.#current_tool = this.#tools[toolNum - 1]!;
        this.#half_bit = this.#current_tool.bit_width/2;
        this.#step_down = this.#current_tool.step_down;

        this.#output += `T${toolNum} M6 \n`;

        this.#spindle_speed = this.#current_tool.spindle_speed;
        this.#output += `S${this.#spindle_speed} M3 \n`;

        this.#currentToolNum = toolNum;
    }

    generateGCode(file: string) {
        this.#addEndCodes();

        const filepath = file.includes('/') ? file : `./${file}`;

        fs.writeFile(filepath, this.#output, (err) => {
            if (err) {
                return console.log(err);
            }
            console.log('File saved successfully.');
        })
    }
}

