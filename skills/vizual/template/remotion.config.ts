import { Config } from "@remotion/cli/config";
// WebGL in headless Chrome: "angle" works on most machines; on a GPU-less Linux box use "swangle".
Config.setChromiumOpenGlRenderer("angle");
Config.setVideoImageFormat("jpeg");
Config.setConcurrency(null);
